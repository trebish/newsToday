# newsToday

A small web app that shows the news story **the most publishers covered today**.
It ranks English-language coverage from open sources and links every story
straight to the original reporting.

## How it works

The backend fetches candidates from two providers:

- **GDELT DOC 2.0** — broad English-language coverage with direct article URLs
  and publisher domains. This is the primary signal.
- **Hacker News (Algolia)** — today's high-scoring stories, used as an
  engagement boost.

Then it:

1. Filters to articles published **today** in `NEWS_TIMEZONE`.
2. Clusters near-duplicate headlines (Jaccard similarity) and identical URLs.
3. Scores each story:
   - **50% coverage** — distinct publisher domains carrying the story
   - **25% engagement** — Hacker News points
   - **15% prominence** — position in the source feed
   - **10% recency**
4. Requires at least one GDELT article in a cluster, so a Hacker News-only link
   (a GitHub issue, a blog post) can never win. If GDELT is down, it falls back
   to all clusters so the app keeps working.
5. Returns the top story, with up to 20 available via `?limit=`.
6. Caches the ranked result for 10 minutes per calendar day.

No API keys are required. "Most covered" is a coverage/engagement proxy, not a
count of actual readers — no keyless source exposes those.

The app is **text-only by design**: GDELT and Hacker News provide headlines,
URLs and publisher domains, not article bodies or images. Every card links out
to the publisher.

## Licensing and attribution

The code is released under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE)
for third-party attribution.

**GDELT requires a citation.** Any use or redistribution of GDELT data must
include a citation to the GDELT Project and a link to
<https://www.gdeltproject.org/>. The API exposes this as `meta.attribution`, and
the UI links to it in the footer. Keep it there.

Why not Google News or Yahoo News? Their RSS terms limit use to personal,
non-commercial feed readers, so they were removed. If you want to add a
commercial news source, see [Adding a source](#adding-a-source).

## Structure

- `backend/` – Express API that fetches, ranks and caches the news.
- `frontend/` – React + Vite UI that displays the top story.

## Prerequisites

- Node.js `26.13.1` (pinned in `.nvmrc` and `.node-version`)
- npm

## Local development

If you use nvm, run `nvm use` from the repository root before installing
dependencies.

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

The API runs on `http://localhost:5000`.

Useful endpoints:

- `GET /health`
- `GET /api/top?limit=1`
- `GET /api/top?limit=5`

Example response:

```json
{
  "articles": [
    {
      "title": "…",
      "description": null,
      "url": "https://publisher.example/story",
      "image": null,
      "source": "publisher.example",
      "publishedAt": "2026-11-29T08:15:00.000Z",
      "coverage": 37,
      "score": 0.9123,
      "reason": "Covered by 37 outlets today · 412 points on Hacker News"
    }
  ],
  "meta": {
    "date": "2026-11-29",
    "timezone": "Europe/Stockholm",
    "asOf": "2026-11-29T09:00:00.000Z",
    "providers": ["gdelt", "hackerNews"],
    "rankedBy": "coverage+engagement",
    "attribution": {
      "name": "GDELT Project",
      "url": "https://www.gdeltproject.org/"
    },
    "degraded": false,
    "cached": false
  }
}
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` requests to the
backend, so CORS is not needed locally.

## Tests

```bash
cd backend
npm test
```

The suite covers timezone/DST boundaries, headline clustering, scoring weights,
reason strings, and the provider parsers.

## Environment variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `NEWS_TIMEZONE` | Timezone used to define "today". Default: `Europe/Stockholm`. |
| `NEWS_PROVIDER` | `hybrid` (default) or `mock` (offline demo data). |
| `GDELT_MIN_INTERVAL_MS` | Minimum gap between GDELT requests. Default: `6000`. |
| `GDELT_TIMEOUT_MS` | GDELT request timeout. Default: `12000`. |
| `HN_MIN_POINTS` | Minimum Hacker News points for a story to count. Default: `50`. |
| `CACHE_TTL_SECONDS` | Cache lifetime in seconds. Default: `600`. |
| `PORT` | Server port. Default: `5000`. |
| `FRONTEND_ORIGIN` | Comma-separated allowed frontend origin(s). If unset, cross-origin requests are blocked. |
| `RATE_LIMIT_MAX` | Requests per minute per client. Default: `60`. |
| `REDIS_URL` | Optional. Share rate limits across instances/deploys. Falls back to an in-memory store. |
| `REDDIT_CLIENT_ID` | Optional, future. Enables the Reddit provider stub. |
| `REDDIT_CLIENT_SECRET` | Optional, future. Enables the Reddit provider stub. |

### Frontend (`frontend/.env`)

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend URL in production, e.g. `https://your-api.onrender.com`. Leave blank for local dev. |

## Deployment

### Backend – Render

A `render.yaml` blueprint is included at the repository root.

1. Push the repo to GitHub.
2. In Render, create a new **Blueprint** from the repo.
3. Set `FRONTEND_ORIGIN` to your frontend URL.
4. Deploy. The service root is `backend/`.

### Frontend – Vercel or Netlify

1. Import the repo.
2. Set the root directory to `frontend`.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add `VITE_API_BASE_URL` pointing to the deployed backend URL.

After deploying, update the backend `FRONTEND_ORIGIN` to the frontend URL and
redeploy the backend if needed.

## Before you launch

The repository ships with production plumbing, but a few things are
intentionally left for you:

- **Set a real contact address.** `frontend/src/components/LegalPanel.jsx` uses
  `hello@example.com` in the Privacy and Takedown text. Replace it.
- **Fill in `repository`** in `backend/package.json` and `frontend/package.json`
  (currently `your-username`).
- **Have the legal pages reviewed.** The Privacy, Terms, Takedown and About
  text is a practical template, not legal advice. It assumes an EU/EEA operator;
  adjust the governing law and retention periods to your situation.
- **Set `FRONTEND_ORIGIN`** in production. CORS fails closed without it.
- **Set `REDIS_URL`** if you run more than one instance, so rate limits are
  shared instead of per-process.

## Adding a source

Providers live in `backend/src/services/providers/` and return objects shaped
like:

```js
{
  title,          // headline
  url,            // direct publisher URL
  image,          // null if the source has no images
  source,         // publisher display name or domain
  domain,         // publisher domain, used for coverage
  description,    // null if unavailable
  publishedAt,    // Date
  feed,           // stable id, e.g. 'gdelt'
  position,       // 0-based position in the feed
  engagement,     // points/likes, or null
}
```

Add the fetch function to `backend/src/services/newsService.js` and register its
`feed` id in `FEED_LABELS` / `DIRECT_FEEDS` in `rank.js`.

**Check the licence first.** Commercial-friendly options include Wikinews
(CC BY 4.0), public-domain government feeds, and paid APIs such as NewsAPI
(commercial plans start around $449/month). Avoid sources whose terms restrict
use to personal, non-commercial feed readers.

## Notes and caveats

- **GDELT** allows roughly one request every 5 seconds. The provider throttles
  requests and the ranked result is cached, so refreshes stay well under that.
  If GDELT rate-limits or hangs, it is skipped for ten minutes and Hacker News
  keeps the app working.
- **GDELT rate-limits by IP.** Datacenter and cloud IPs — including most PaaS
  hosts — are frequently throttled with HTTP `429`. When that happens the API
  serves the last good coverage-ranked result, or Hacker News stories with
  `meta.partial: true`, and the UI says so. For a paid product, plan on a
  licensed news API as the primary source rather than relying on GDELT alone.
- **Hacker News** is queried with a points floor and a "today" window, so stale
  front-page items are excluded.
- **No images or descriptions.** Both providers return headlines and URLs only.
  The UI renders text-only cards; the API keeps `image` and `description` fields
  (always `null`) so a richer source can be added without a breaking change.
- **Reddit** public endpoints return `403`/`429` from datacenter IPs, so Reddit
  is disabled. The provider stub is ready for OAuth credentials later.
- **Fallbacks:** if every live source fails, the API returns the last good
  result, then built-in demo data, with `meta.degraded: true`. If GDELT alone
  fails, it returns the last good coverage-ranked result when one exists;
  otherwise it serves Hacker News stories with `meta.partial: true` and the UI
  says so.
