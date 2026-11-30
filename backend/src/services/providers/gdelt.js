const axios = require('axios');
const { domainFromUrl } = require('./common');

const ENDPOINT = 'https://api.gdeltproject.org/api/v2/doc/doc';
const MIN_INTERVAL_MS = Number(process.env.GDELT_MIN_INTERVAL_MS || 6000);
const REQUEST_TIMEOUT_MS = Number(process.env.GDELT_TIMEOUT_MS || 12000);
const BLOCK_AFTER_FAILURE_MS = 10 * 60 * 1000;

let lastRequestAt = 0;
let blockedUntil = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function throttle() {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

/**
 * Parse GDELT's `seendate` format: 20261128T194500Z.
 */
function parseSeenDate(value) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(String(value || ''));
  if (!match) return null;

  return new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6]),
    ),
  );
}

async function requestArticles() {
  await throttle();

  const response = await axios.get(ENDPOINT, {
    params: {
      query: 'sourcelang:english',
      mode: 'artlist',
      maxrecords: 250,
      format: 'json',
      timespan: '1d',
      sort: 'hybridrel',
    },
    headers: { 'User-Agent': 'newsToday/1.0' },
    timeout: REQUEST_TIMEOUT_MS,
  });

  return response.data?.articles ?? [];
}

async function fetchGdelt() {
  if (Date.now() < blockedUntil) return [];

  try {
    const raw = await requestArticles();

    return raw
      .map((article, position) => {
        const url = typeof article.url === 'string' ? article.url : '';
        const publishedAt = parseSeenDate(article.seendate);
        const domain = article.domain || domainFromUrl(url);

        return {
          title: String(article.title || '').trim(),
          url,
          image: null,
          source: domain || 'Unknown source',
          domain: domain || null,
          description: null,
          publishedAt,
          feed: 'gdelt',
          position,
          engagement: null,
        };
      })
      .filter((article) => article.title && article.url && article.publishedAt);
  } catch (error) {
    // GDELT rate-limits by IP and can also hang. Skip it for ten minutes
    // instead of paying the timeout on every refresh; Hacker News still
    // produces results in the meantime.
    blockedUntil = Date.now() + BLOCK_AFTER_FAILURE_MS;
    console.warn(`[gdelt] fetch failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchGdelt, parseSeenDate };
