require("dotenv").config();
const express = require("express");
const cheerio = require("cheerio");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function extractMainText(html, pageUrl) {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg, canvas, iframe, header, footer, nav, aside, form, button").remove();
  $("[role='navigation'], [aria-hidden='true']").remove();

  const title = ($("title").first().text() || "").trim();
  const metaDesc = ($('meta[name="description"]').attr("content") || "").trim();

  const candidates = [
    "article",
    "main",
    "[role='main']",
    ".content",
    ".post",
    ".article",
    "#content",
    "#main",
    "body",
  ];

  let bestText = "";
  for (const sel of candidates) {
    const el = $(sel).first();
    if (!el.length) continue;
    const text = el
      .text()
      .replace(/\s+/g, " ")
      .trim();
    if (text.length > bestText.length) bestText = text;
  }

  // Fallback: collect paragraph text
  if (bestText.length < 200) {
    const parts = [];
    $("h1, h2, h3, p, li").each((_, el) => {
      const t = $(el).text().replace(/\s+/g, " ").trim();
      if (t.length > 40) parts.push(t);
    });
    const joined = parts.join("\n").trim();
    if (joined.length > bestText.length) bestText = joined;
  }

  bestText = bestText.replace(/\s+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const maxChars = 12000;
  if (bestText.length > maxChars) bestText = bestText.slice(0, maxChars);

  return { title, metaDesc, text: bestText, source: pageUrl };
}

async function summarizeWithGroq({ title, text, url }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_groq_api_key_here") {
    const err = new Error("Missing GROQ_API_KEY. Add a free key from https://console.groq.com/keys to .env.");
    err.code = "NO_API_KEY";
    throw err;
  }

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  const prompt = [
    "Summarize the following webpage content for a general reader.",
    "Return:",
    "- A 1-sentence overview",
    "- 3 to 6 bullet points with the key facts/ideas",
    "- A short 'Who it's for' line if applicable",
    "Be faithful to the text. If content is sparse or unclear, say so.",
    "",
    `URL: ${url}`,
    title ? `Title: ${title}` : null,
    "",
    "Content:",
    text,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 500,
      messages: [
        { role: "system", content: "You are a precise, helpful summarizer." },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Groq API error (${response.status}): ${body.slice(0, 300)}`);
  }

  const data = await response.json();
  const summary = data?.choices?.[0]?.message?.content?.trim();
  if (!summary) throw new Error("Groq API returned an empty summary.");
  return { summary, model };
}

app.post("/api/summarize", async (req, res) => {
  const { url } = req.body || {};
  if (!url || typeof url !== "string" || !isValidHttpUrl(url)) {
    return res.status(400).json({ error: "Please provide a valid http/https URL." });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const pageResp = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AI-Web-Scraper/1.0; +https://localhost)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
    }).finally(() => clearTimeout(timeout));

    if (!pageResp.ok) {
      return res.status(502).json({ error: `Failed to fetch URL (${pageResp.status}).` });
    }
    const contentType = pageResp.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return res.status(400).json({ error: "URL did not return an HTML page." });
    }

    const html = await pageResp.text();
    const extracted = extractMainText(html, url);
    if (!extracted.text || extracted.text.length < 60) {
      return res.status(422).json({ error: "Could not extract enough readable text from that page." });
    }

    const ai = await summarizeWithGroq({ title: extracted.title, text: extracted.text, url });
    return res.json({
      url,
      title: extracted.title || null,
      summary: ai.summary,
      model: ai.model,
      excerpt: extracted.text.slice(0, 280),
    });
  } catch (err) {
    if (err.name === "AbortError") {
      return res.status(504).json({ error: "Timed out while fetching the page." });
    }
    if (err.code === "NO_API_KEY") {
      return res.status(500).json({ error: err.message });
    }
    console.error("Summarize error:", err);
    return res.status(500).json({ error: err.message || "Something went wrong while summarizing." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`AI Web Scraper running at http://localhost:${PORT}`);
});
