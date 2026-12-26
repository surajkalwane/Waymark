# Waymark — Context-Aware Bookmark & Link Organizer

[**Live Demo**](https://waymark-397976268470.asia-southeast1.run.app) · [Source code](https://github.com/surajkalwane/Waymark)

Waymark is a full-stack bookmark and link organizer that fetches webpage metadata, summarizes content, assigns topic tags, detects content types, and lets you rediscover saved links through natural-language and semantic search—without relying on manual folders.

## Key Features

- **Smart Link Saving**: Paste any public URL to validate, normalize, check for duplicates, safely fetch page metadata and readable content, generate a grounded summary, assign 3–6 tags, classify the content type, and extract key takeaways.
- **Natural-Language & Semantic Search**: Ask questions like *"Articles about Python I saved last month"* or *"Links about machine learning I haven't read"*. Combines server-side Gemini query parsing and `gemini-embedding-2` cosine similarity with field-weighted keyword ranking and explicit match explanations. Gracefully falls back to local natural-language filter parsing when AI credentials are unavailable.
- **Automatic Topic Organization**: Dynamically groups bookmarks into topic collections with inline tag renaming and removal.
- **Full Library Management**: Grid and list layouts, sorting, multi-faceted filtering (topic, type, domain, date saved, read status), favorites, reading list, personal notes, bulk selection/actions, duplicate detection, and JSON/CSV export plus JSON/Netscape HTML import.
- **Dark & Light Themes**: Dark-first design with a full light theme and smooth theme toggle transition.
- **Private Local Workspaces**: Bookmarks persist in browser `localStorage` scoped per workspace profile (with zero cloud setup required). Users can sign out, switch workspaces, export backups, or permanently delete all saved data from Settings.

## Architecture

- **Frontend**: React 19, Vite, Tailwind CSS v4, TypeScript
- **Backend**: Express (`server.ts`) running alongside Vite middleware in development and serving the static build in production
  - `server/ssrf.ts` — URL validation, private/loopback/link-local/metadata IP blocking (IPv4 & IPv6), DNS verification, manual redirect hop re-validation, timeouts, and streaming byte limits
  - `server/extractor.ts` — HTML metadata, OpenGraph/Twitter image, favicon, readable text extraction, and content-type heuristics
  - `server/gemini.ts` — Server-side `@google/genai` client using `gemini-helium` (Interactions API with JSON schema) for summarization/tagging/query understanding and `gemini-embedding-2` for embeddings
- **Pure Logic Modules**:
  - `src/utils/urlUtils.ts` — URL validation, tracking-param stripping, and duplicate normalization
  - `src/utils/searchEngine.ts` — Local natural-language intent parser, cosine similarity, hybrid ranker, and match reason builder
  - `src/utils/importExport.ts` — JSON/CSV export (with formula-injection escaping) and JSON/Netscape HTML bookmark import

## Configuration

Copy `.env.example` to `.env` for local runs (or configure via **Settings > Secrets** in AI Studio):

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

API keys remain strictly on the server and are never exposed to browser code.

If `GEMINI_API_KEY` is not set or an AI request fails, Waymark clearly reports the limitation instead of fabricating summaries, keeps webpage saving functional, and uses the local keyword & natural-language filter fallback for search.

## Development & Build

```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run lint     # TypeScript check
npm run build    # Builds client bundle + server bundle
npm test         # Runs all server and frontend utility tests
npm start        # Runs production server
```

## Current demo and alternative Vercel deployment

The current public demo is hosted on Google Cloud Run: [Live Demo](https://waymark-397976268470.asia-southeast1.run.app). The Vercel instructions below describe an alternative deployment configuration included in this repository; they are not the current live demo host.


Waymark is preconfigured for zero-friction Vercel deployment with serverless API functions and SPA client routing:

1. **Push to GitHub**: Connect your repository to GitHub using the **GitHub** button in AI Studio (or push your repository from git).
2. **Import into Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new) and select your GitHub repository.
   - Vercel automatically detects `dist` and uses `npm run build` as defined in `vercel.json`.
3. **Set Environment Variables**:
   - Under **Project Settings > Environment Variables**, add `GEMINI_API_KEY` with your Google Gemini API key.
4. **Deploy**: Click **Deploy**. Vercel serves the static frontend from `dist` and mounts the API routes at `/api/*` via `api/index.ts`.


## Unit Tests

Run the complete test suite using the repository's configured Node test runner:

```bash
npm test
```

This runs every `server/*.test.ts` and `src/utils/*.test.ts` file, including newly added tests.

## Limitations & Notes

- **Cloud Persistence**: Because cloud database provisioning (Firebase) was declined during setup, bookmarks are stored privately in the browser (`localStorage`) scoped per workspace profile rather than synced across devices. Use JSON/CSV export in **Settings** to back up or move libraries between devices.
- **Bot-Protected Websites**: Some sites block automated server requests or require JavaScript rendering; Waymark explains the limitation and still lets you save and edit those links manually.
