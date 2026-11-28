# newsToday

A small web app that shows the most popular news story of the day.

## Prerequisites

- Node.js `26.13.1` (pinned in `.nvmrc` and `.node-version`)
- npm

## Structure

- `backend/` – Express API that fetches and ranks news, with caching and rate limiting.
- `frontend/` – React + Vite UI that displays the top story.

## Local development

If you use nvm, run `nvm use` from the repository root before installing dependencies.

### 1. Backend

```bash
cd backend
cp .env.example .env
# Add your NewsAPI key to .env, or leave NEWSAPI_KEY blank to use mock data.
npm install
npm run dev
```

The API runs on `http://localhost:5000`.

Useful endpoints:

- `GET /health`
- `GET /api/top?limit=1`
- `GET /api/top?limit=5`

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` requests to the backend.

## Environment variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `NEWSAPI_KEY` | NewsAPI.org API key. Leave blank to use built-in mock data. |
| `PORT` | Server port. Default: `5000`. |
| `FRONTEND_ORIGIN` | Comma-separated allowed frontend origin(s). |
| `CACHE_TTL_SECONDS` | Cache lifetime in seconds. Default: `600`. |

### Frontend (`frontend/.env`)

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend URL in production, e.g. `https://your-api.onrender.com`. Leave blank for local dev. |

## Free deployment

### Backend – Render

A `render.yaml` blueprint is included at the repository root.

1. Push the repo to GitHub.
2. In Render, create a new **Blueprint** from the repo.
3. Set the `NEWSAPI_KEY` and `FRONTEND_ORIGIN` environment variables.
4. Deploy. The service root is `backend/`.

### Frontend – Vercel or Netlify

1. Import the repo.
2. Set the root directory to `frontend`.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add `VITE_API_BASE_URL` pointing to the deployed backend URL.

After deploying, update the backend `FRONTEND_ORIGIN` to the frontend URL and redeploy the backend if needed.

## Notes

- NewsAPI’s free tier is intended for development. Caching is enabled by default to reduce API calls.
- If `NEWSAPI_KEY` is not set, the API returns demo articles so the app works offline.
