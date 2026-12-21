# AI Web Scraper

Simple full-stack app: paste a webpage URL, the backend scrapes its main text, sends it to a free AI API (Groq) for summarization, and displays the result.

## Stack
- **Frontend:** Vanilla HTML/CSS/JS (served by the backend from `public/`)
- **Backend:** Node.js + Express (`server.js`)
- **Scraping:** `cheerio` (extracts main readable text from HTML)
- **AI:** [Groq API](https://console.groq.com) (free tier), model `openai/gpt-oss-20b` by default

## Prerequisites
- [Node.js](https://nodejs.org/) 18+ (includes npm)
- A free Groq API key: https://console.groq.com/keys

## Project layout
```
.
├── server.js          # Backend API + serves the frontend
├── public/
│   └── index.html     # Frontend UI
├── .env.example       # Example env file (copy this to .env)
├── .env               # Your local secrets (create this; not committed)
├── package.json
└── README.md
```

## 1) Install dependencies
From the project root (`scrapper/`):

```bash
npm install
```

## 2) Configure the AI API key (.env)
The backend reads the API key from a `.env` file in the **project root** (same folder as `server.js` and `package.json`).

1. Create the file by copying the example:
   - **Windows (PowerShell / CMD):**
     ```bash
     copy .env.example .env
     ```
   - **macOS / Linux:**
     ```bash
     cp .env.example .env
     ```
2. Open `.env` and set your key:
   ```env
   PORT=3000
   GROQ_API_KEY=gsk_your_real_key_here
   # Optional: override the model
   # GROQ_MODEL=openai/gpt-oss-20b
   ```

> Important: keep `.env` private. It is already listed in `.gitignore` and should not be committed.

## 3) Run the backend (and frontend) locally
This project serves the frontend from the same Express server, so one command runs both:

```bash
npm start
```

You should see:
```
AI Web Scraper running at http://localhost:3000
```

Then open the frontend in your browser:
- http://localhost:3000

For auto-restart during development:
```bash
npm run dev
```

## How to use
1. Open http://localhost:3000
2. Paste a page URL (e.g. an article or docs page)
3. Click **Summarize**
4. The summary appears below (a loading state shows while processing)

## API
`POST /api/summarize`

Request body:
```json
{ "url": "https://example.com/article" }
```

Response (success):
```json
{
  "url": "https://example.com/article",
  "title": "Page title",
  "summary": "...",
  "model": "openai/gpt-oss-20b",
  "excerpt": "First 280 chars of extracted text..."
}
```

Health check: `GET /api/health` → `{ "ok": true }`

## Troubleshooting
- **"Missing GROQ_API_KEY..."** — `.env` is missing or the key is not set. Make sure `.env` is in the project root (next to `server.js`) and contains `GROQ_API_KEY=...`, then restart the server.
- **"model ... does not exist / model_not_found"** — set `GROQ_MODEL=openai/gpt-oss-20b` (or remove `GROQ_MODEL` to use the default) and restart.
- **"Could not extract enough readable text..."** — the page may be JS-rendered, paywalled, or mostly non-text. Try a simple article/docs URL.
- **Port already in use** — change `PORT` in `.env` (e.g. `PORT=3001`) and restart.

## Notes
- Only basic HTML pages are supported (no JS-rendered/SPAs or bot-protected sites).
- No paid API keys required; Groq offers a free tier.
- Scrape is capped (~12k chars) to keep requests small and fast.
