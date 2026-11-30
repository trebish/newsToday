require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { fetchTopNews } = require('./services/newsService');

const app = express();
const PORT = process.env.PORT || 5000;

// Most PaaS hosts (Render included) terminate TLS in front of the app. Without
// this, express-rate-limit keys every request on the proxy's IP.
app.set('trust proxy', 1);

app.use(helmet());
app.disable('x-powered-by');

const allowedOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!allowedOrigins.length) {
  console.warn('[cors] FRONTEND_ORIGIN is not set; cross-origin requests are blocked.');
}

// Fail closed: with no allow-list configured, no CORS headers are sent. The
// Vite dev server proxies /api, so local development works without CORS.
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));

/**
 * A Redis-backed store keeps rate limits working across deploys and multiple
 * instances. It is optional so local development needs no Redis server.
 */
async function createRateLimitStore() {
  const url = process.env.REDIS_URL;
  if (!url) {
    console.warn('[rate-limit] REDIS_URL is not set; using the in-memory store.');
    return undefined;
  }

  try {
    const { createClient } = require('redis');
    const { RedisStore } = require('rate-limit-redis');
    const client = createClient({ url, socket: { connectTimeout: 5000 } });

    client.on('error', (error) => console.error('[redis]', error.message));
    await client.connect();

    return new RedisStore({ sendCommand: (...args) => client.sendCommand(args) });
  } catch (error) {
    console.error('[rate-limit] Redis unavailable, falling back to memory:', error.message);
    return undefined;
  }
}

async function start() {
  const store = await createRateLimitStore();

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: Number(process.env.RATE_LIMIT_MAX || 60),
      standardHeaders: true,
      legacyHeaders: false,
      ...(store ? { store } : {}),
      message: { error: 'Too many requests. Please try again in a minute.' },
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/top', async (req, res, next) => {
    try {
      const limit = Number.parseInt(req.query.limit, 10) || 1;
      const { articles, meta } = await fetchTopNews(limit);
      res.json({ articles, meta });
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    console.error(error.cause || error);
    res.status(error.statusCode || 500).json({
      error: error.publicMessage || 'Something went wrong while loading the news.',
    });
  });

  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
  });
}

start();
