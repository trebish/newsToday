const axios = require('axios');
const { toDate, domainFromUrl } = require('./common');

// `search_by_date` with a points floor is a better "today's news" signal than
// `search` with `tags=front_page`: front-page items are usually several days
// old by submission time and get filtered out by the "today" window.
const ENDPOINT = 'https://hn.algolia.com/api/v1/search_by_date';
const HITS_PER_PAGE = 100;
const MIN_POINTS = Number(process.env.HN_MIN_POINTS || 50);

// Hacker News front pages are full of social posts and code repositories. They
// are useful as an engagement boost for a story that also has press coverage,
// but they should never be presented as news on their own.
const NON_NEWS_DOMAINS = [
  'twitter.com',
  'x.com',
  'github.com',
  'gitlab.com',
  'youtube.com',
  'youtu.be',
  'reddit.com',
  'news.ycombinator.com',
  'linkedin.com',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'bsky.app',
  'mastodon.social',
];

function isNonNewsDomain(domain) {
  if (!domain) return false;
  const normalized = domain.toLowerCase();
  return NON_NEWS_DOMAINS.some(
    (blocked) => normalized === blocked || normalized.endsWith(`.${blocked}`),
  );
}

function mapHit(hit, position) {
  const url = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;

  return {
    title: String(hit.title || '').trim(),
    url,
    image: null,
    source: 'Hacker News',
    domain: domainFromUrl(url),
    description: null,
    publishedAt: toDate(hit.created_at),
    feed: 'hackerNews',
    position,
    engagement: Number(hit.points) || 0,
  };
}

/**
 * @param {{ since?: number }} options `since` is a Unix timestamp in seconds;
 *   only stories submitted after it are returned.
 */
async function fetchHackerNews({ since } = {}) {
  try {
    const numericFilters = [`points>${MIN_POINTS}`];
    if (Number.isFinite(since)) {
      numericFilters.push(`created_at_i>${Math.floor(since)}`);
    }

    const response = await axios.get(ENDPOINT, {
      params: {
        tags: 'story',
        hitsPerPage: HITS_PER_PAGE,
        numericFilters: numericFilters.join(','),
      },
      headers: { 'User-Agent': 'newsToday/1.0' },
      timeout: 15000,
    });

    return (response.data?.hits ?? [])
      .map(mapHit)
      .filter((article) => article.title && article.url && article.publishedAt)
      .filter((article) => !isNonNewsDomain(article.domain));
  } catch (error) {
    console.warn(`[hackerNews] fetch failed: ${error.message}`);
    return [];
  }
}

module.exports = { fetchHackerNews, mapHit, isNonNewsDomain, MIN_POINTS };
