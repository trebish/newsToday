const axios = require('axios');
const cache = require('../utils/cache');

const NEWS_API_URL = 'https://newsapi.org/v2/everything';
const CACHE_KEY = 'top-articles';
const MAX_ARTICLES = 50;

const mockArticles = [
  {
    title: 'Global markets rally as inflation cools',
    description:
      'Investors welcomed fresh data suggesting price pressures are easing across major economies.',
    url: 'https://example.com/markets-rally',
    image: 'https://picsum.photos/seed/markets/1200/675',
    source: 'Demo News',
    publishedAt: new Date().toISOString(),
    author: 'Demo Staff',
  },
  {
    title: 'New climate agreement reached at summit',
    description:
      'World leaders announced a framework to accelerate renewable energy adoption.',
    url: 'https://example.com/climate-summit',
    image: 'https://picsum.photos/seed/climate/1200/675',
    source: 'Demo News',
    publishedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    author: 'Demo Staff',
  },
  {
    title: 'Breakthrough in battery technology announced',
    description:
      'Researchers say the new design could significantly extend the range of electric vehicles.',
    url: 'https://example.com/battery-breakthrough',
    image: 'https://picsum.photos/seed/battery/1200/675',
    source: 'Demo News',
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    author: 'Demo Staff',
  },
];

function mapArticle(article) {
  return {
    title: article.title,
    description: article.description,
    url: article.url,
    image: article.urlToImage,
    source: article.source?.name || 'Unknown source',
    publishedAt: article.publishedAt,
    author: article.author,
  };
}

async function fetchTopArticles(limit = 1) {
  const safeLimit = Math.min(Math.max(Number(limit) || 1, 1), 20);
  const cached = cache.get(CACHE_KEY);

  if (cached) {
    return cached.slice(0, safeLimit);
  }

  const apiKey = process.env.NEWSAPI_KEY;

  if (!apiKey) {
    cache.set(CACHE_KEY, mockArticles);
    return mockArticles.slice(0, safeLimit);
  }

  try {
    const response = await axios.get(NEWS_API_URL, {
      params: {
        q: 'news',
        sortBy: 'popularity',
        language: 'en',
        pageSize: MAX_ARTICLES,
        from: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      },
      headers: {
        'X-Api-Key': apiKey,
      },
      timeout: 10000,
    });

    const articles = (response.data.articles || [])
      .filter((article) => article.title && article.url)
      .map(mapArticle);

    if (!articles.length) {
      throw new Error('No articles returned from NewsAPI');
    }

    cache.set(CACHE_KEY, articles);
    return articles.slice(0, safeLimit);
  } catch (error) {
    const statusCode = error.response?.status;
    const publicError = new Error('Unable to fetch news right now.');
    publicError.statusCode = statusCode === 429 ? 429 : 502;
    publicError.publicMessage =
      statusCode === 429
        ? 'The news service rate limit was reached. Please try again later.'
        : 'The news service is unavailable right now. Please try again later.';
    publicError.cause = error;
    throw publicError;
  }
}

module.exports = { fetchTopArticles };
