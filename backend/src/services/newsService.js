const cache = require('../utils/cache');
const { getDayRange } = require('../utils/today');
const { clusterArticles, scoreClusters, toArticle, canonicalUrl } = require('./rank');
const { fetchGdelt } = require('./providers/gdelt');
const { fetchHackerNews } = require('./providers/hackerNews');
const { fetchReddit, isEnabled: redditEnabled } = require('./providers/reddit');

const CACHE_PREFIX = 'top-articles';
const LAST_GOOD_KEY = 'top-articles:last';
const MAX_LIMIT = 20;

const GDELT_ATTRIBUTION = {
  name: 'GDELT Project',
  url: 'https://www.gdeltproject.org/',
};

const mockArticles = [
  {
    title: 'Global markets rally as inflation cools',
    description:
      'Investors welcomed fresh data suggesting price pressures are easing across major economies.',
    url: 'https://example.com/markets-rally',
    image: null,
    source: 'Demo News',
    publishedAt: new Date().toISOString(),
    coverage: 0,
    score: 0,
    reason: 'Demo data — live sources are unavailable',
  },
  {
    title: 'New climate agreement reached at summit',
    description:
      'World leaders announced a framework to accelerate renewable energy adoption.',
    url: 'https://example.com/climate-summit',
    image: null,
    source: 'Demo News',
    publishedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    coverage: 0,
    score: 0,
    reason: 'Demo data — live sources are unavailable',
  },
  {
    title: 'Breakthrough in battery technology announced',
    description:
      'Researchers say the new design could significantly extend the range of electric vehicles.',
    url: 'https://example.com/battery-breakthrough',
    image: null,
    source: 'Demo News',
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    coverage: 0,
    score: 0,
    reason: 'Demo data — live sources are unavailable',
  },
];

function clampLimit(value) {
  return Math.min(Math.max(Number(value) || 1, 1), MAX_LIMIT);
}

function asDate(value) {
  if (value instanceof Date) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isValidArticle(article) {
  if (!article || !article.title || !article.url) return false;
  if (!/^https?:\/\//i.test(article.url)) return false;
  if (/\[(removed|deleted)\]/i.test(article.title)) return false;
  return asDate(article.publishedAt) !== null;
}

function activeProviders(provider) {
  if (provider === 'mock') return ['mock'];
  return ['gdelt', 'hackerNews'];
}

function buildMeta({
  dateKey,
  timezone,
  provider,
  degraded,
  cached,
  mock = false,
  partial = false,
  asOf = new Date().toISOString(),
}) {
  return {
    date: dateKey,
    timezone,
    asOf,
    providers: activeProviders(provider),
    rankedBy: 'coverage+engagement',
    attribution: GDELT_ATTRIBUTION,
    degraded,
    cached,
    ...(partial ? { partial: true } : {}),
    ...(mock ? { mock: true } : {}),
  };
}

async function fetchTopNews(limit = 1) {
  const safeLimit = clampLimit(limit);
  const timezone = process.env.NEWS_TIMEZONE || 'Europe/Stockholm';
  // Only `mock` is a distinct mode now; anything else runs the live pipeline.
  const provider = process.env.NEWS_PROVIDER === 'mock' ? 'mock' : 'hybrid';
  const now = new Date();
  const { start, end, dateKey } = getDayRange(now, timezone);
  const cacheKey = `${CACHE_PREFIX}:${dateKey}:${timezone}:${provider}`;

  if (provider === 'mock') {
    return {
      articles: mockArticles.slice(0, safeLimit),
      meta: buildMeta({ dateKey, timezone, provider, degraded: true, cached: false, mock: true }),
    };
  }

  const cached = cache.get(cacheKey);
  if (cached?.articles?.length) {
    return {
      articles: cached.articles.slice(0, safeLimit),
      meta: buildMeta({
        dateKey,
        timezone,
        provider,
        degraded: false,
        cached: true,
        partial: cached.partial === true,
        asOf: cached.fetchedAt,
      }),
    };
  }

  const results = await Promise.allSettled([
    fetchGdelt(),
    fetchHackerNews({ since: Math.floor(start.getTime() / 1000) }),
    ...(redditEnabled() ? [fetchReddit()] : []),
  ]);
  const fetched = results
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value || []);

  const seen = new Set();
  const articles = fetched
    .filter(isValidArticle)
    .map((article) => ({ ...article, publishedAt: asDate(article.publishedAt) }))
    .filter(
      (article) =>
        article.publishedAt >= start &&
        article.publishedAt < end &&
        article.publishedAt.getTime() <= now.getTime() + 5 * 60 * 1000
    )
    .filter((article) => {
      const key = canonicalUrl(article.url);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  if (!articles.length) {
    const lastGood = cache.get(LAST_GOOD_KEY);
    if (lastGood?.articles?.length) {
      return {
        articles: lastGood.articles.slice(0, safeLimit),
        meta: buildMeta({
          dateKey,
          timezone,
          provider,
          degraded: true,
          cached: true,
          asOf: lastGood.fetchedAt,
        }),
      };
    }

    return {
      articles: mockArticles.slice(0, safeLimit),
      meta: buildMeta({ dateKey, timezone, provider, degraded: true, cached: false, mock: true }),
    };
  }

  const gdeltCount = articles.filter((article) => article.feed === 'gdelt').length;

  // If the primary coverage source is unavailable, prefer the last good
  // coverage-ranked result over a Hacker News-only ranking.
  if (!gdeltCount) {
    const lastGood = cache.get(LAST_GOOD_KEY);
    if (lastGood?.articles?.length) {
      return {
        articles: lastGood.articles.slice(0, safeLimit),
        meta: buildMeta({
          dateKey,
          timezone,
          provider,
          degraded: true,
          cached: true,
          partial: true,
          asOf: lastGood.fetchedAt,
        }),
      };
    }
  }

  const clusters = clusterArticles(articles);
  // "Most popular news" should come from real press coverage. Hacker News can
  // boost a story, but an HN-only link (e.g. a GitHub issue) should not win.
  // If GDELT returns nothing, fall back to all clusters so the app still works.
  const newsClusters = clusters.filter((group) =>
    group.some((article) => article.feed === 'gdelt'),
  );
  const eligibleClusters = newsClusters.length ? newsClusters : clusters;

  const ranked = scoreClusters(eligibleClusters, {
    now,
    dayLength: end.getTime() - start.getTime(),
  });
  const top = ranked.slice(0, MAX_LIMIT).map(toArticle);

  if (!top.length) {
    return {
      articles: mockArticles.slice(0, safeLimit),
      meta: buildMeta({ dateKey, timezone, provider, degraded: true, cached: false, mock: true }),
    };
  }

  const fetchedAt = new Date().toISOString();
  const payload = { articles: top, fetchedAt, partial: gdeltCount === 0 };

  cache.set(cacheKey, payload);
  cache.set(LAST_GOOD_KEY, payload, 0);

  return {
    articles: top.slice(0, safeLimit),
    meta: buildMeta({
      dateKey,
      timezone,
      provider,
      degraded: false,
      cached: false,
      partial: gdeltCount === 0,
      asOf: fetchedAt,
    }),
  };
}

async function fetchTopArticles(limit = 1) {
  const { articles } = await fetchTopNews(limit);
  return articles;
}

module.exports = { fetchTopNews, fetchTopArticles, mockArticles };
