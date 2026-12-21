# AI Web Scraper

Simple full-stack app: paste a URL, the backend scrapes the page text, sends it to a free AI API (Groq) for summarization, and displays the result.

## Stack
- **Frontend:** Vanilla HTML/CSS/JS (served by Express)
- **Backend:** Node.js + Express
- **Scraping:** `cheerio` (extracts main readable text from HTML)
- **AI:** [Groq API](https://console.groq.com) (free tier) using an OpenAI-compatible chat completions endpoint

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create your env file and add a free Groq API key:
   ```bash
   copy .env.example .env
   ```
   Get a key at https://console.groq.com/keys and set `GROQ_API_KEY` in `.env`.

3. Start the server:
   ```bash
   npm start
   ```
   Open http://localhost:3000

## How it works
- `POST /api/summarize` with `{ "url": "https://..." }`
- Backend fetches the page (15s timeout), extracts main text with Cheerio, trims to ~12k chars.
- Extracted text is sent to Groq (`openai/gpt-oss-20b` by default) for a concise summary.
- The summary is returned and rendered on the page with a loading state.

## Notes
- Only basic HTML pages are supported (no JS-rendered/SPAs or bot-protected sites).
- No paid API keys required; Groq offers a free tier.
