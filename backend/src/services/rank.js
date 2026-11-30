const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'to',
  'in',
  'on',
  'for',
  'and',
  'with',
  'after',
  'over',
  'as',
  'at',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'its',
  'it',
  'this',
  'that',
  's',
  'new',
  'says',
  'say',
]);

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
  'fbclid',
  'oc',
  'hl',
  'gl',
  'ceid',
  'guccounter',
  'guce_referrer',
  'guce_referrer_sig',
]);

// Feeds that give us a direct publisher URL (no redirector in between).
const DIRECT_FEEDS = new Set(['gdelt', 'hackerNews']);

const FEED_LABELS = {
  gdelt: 'GDELT',
  hackerNews: 'Hacker News',
  reddit: 'Reddit',
};

/**
 * Remove a trailing " - Publisher" / " | Publisher" suffix when it is safe.
 */
function stripPublisherSuffix(title, source) {
  let result = String(title || '').trim();

  if (source) {
    for (const separator of [' - ', ' | ', ' – ', ' — ']) {
      const suffix = `${separator}${source}`;
      if (result.toLowerCase().endsWith(suffix.toLowerCase())) {
        return result.slice(0, -suffix.length).trim();
      }
    }
  }

  const match = /^(.*?)\s+[-|–—]\s+([^-|–—]{2,60})$/.exec(result);
  if (match) {
    const restWords = match[1].trim().split(/\s+/).filter(Boolean).length;
    const suffixWords = match[2].trim().split(/\s+/).filter(Boolean).length;
    if (restWords >= 3 && suffixWords <= 6) return match[1].trim();
  }

  return result;
}

function normalizeTitle(title, source) {
  const cleaned = stripPublisherSuffix(title, source)
    .toLowerCase()
    .replace(/&#\d+;/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ');

  const tokens = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));

  return new Set(tokens);
}

function jaccard(a, b) {
  if (!a?.size || !b?.size) return 0;

  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }

  return intersection / (a.size + b.size - intersection);
}

function canonicalUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    parsed.hostname = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    for (const key of [...parsed.searchParams.keys()]) {
      const normalized = key.toLowerCase();
      if (TRACKING_PARAMS.has(normalized) || normalized.startsWith('utm_')) {
        parsed.searchParams.delete(key);
      }
    }

    const path = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = path || '/';

    return parsed.toString();
  } catch {
    return String(url || '').trim().toLowerCase();
  }
}

/**
 * Reduce a domain or publisher name to a comparable key, so
 * "theguardian.com", "www.theguardian.com" and "The Guardian" all match.
 */
function publisherKey(value) {
  if (!value) return '';

  let text = String(value).toLowerCase().trim();
  try {
    text = new URL(text).hostname;
  } catch {
    // Not a URL; treat it as a publisher name.
  }

  return text
    .replace(/^www\./, '')
    .replace(/(\.[a-z]{2,4})+$/i, '')
    .replace(/^the/, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Group near-duplicate headlines and identical URLs. O(n²) is acceptable for
 * the ~400 articles fetched per refresh.
 */
function clusterArticles(articles, threshold = 0.5) {
  const count = articles.length;
  const parent = Array.from({ length: count }, (_, index) => index);

  function find(index) {
    let root = index;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root]];
      root = parent[root];
    }
    return root;
  }

  function union(a, b) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  }

  const tokenSets = articles.map((article) => normalizeTitle(article.title, article.source));
  const urls = articles.map((article) => canonicalUrl(article.url));

  const byUrl = new Map();
  for (let index = 0; index < count; index += 1) {
    const url = urls[index];
    if (!url) continue;
    if (byUrl.has(url)) union(index, byUrl.get(url));
    else byUrl.set(url, index);
  }

  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      if (find(i) === find(j)) continue;
      if (jaccard(tokenSets[i], tokenSets[j]) >= threshold) union(i, j);
    }
  }

  const groups = new Map();
  for (let index = 0; index < count; index += 1) {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(articles[index]);
  }

  return [...groups.values()];
}

/**
 * Score each cluster from coverage, feed breadth, engagement, prominence and
 * recency. Returns clusters sorted best-first.
 */
function scoreClusters(clusters, { now = new Date(), dayLength = 24 * 60 * 60 * 1000 } = {}) {
  const safeDayLength = Math.max(Number(dayLength) || 0, 1);

  const feedLengths = new Map();
  for (const group of clusters) {
    for (const article of group) {
      const length = Math.max(feedLengths.get(article.feed) || 0, (article.position || 0) + 1);
      feedLengths.set(article.feed, length);
    }
  }

  const raw = clusters.map((group) => {
    const publishers = new Set();
    for (const article of group) {
      const domainKey = publisherKey(article.domain);
      if (domainKey) publishers.add(domainKey);

      for (const related of article.relatedSources || []) {
        const relatedKey = publisherKey(related);
        if (relatedKey) publishers.add(relatedKey);
      }
    }

    const feeds = new Set(group.map((article) => article.feed));
    const engagement = Math.max(0, ...group.map((article) => Number(article.engagement) || 0));

    const prominenceValues = group.map((article) => {
      const length = feedLengths.get(article.feed) || 1;
      const position = Math.min(Math.max(article.position || 0, 0), length);
      return 1 - position / length;
    });
    const prominence =
      prominenceValues.reduce((sum, value) => sum + value, 0) /
      Math.max(prominenceValues.length, 1);

    const newest = Math.max(
      ...group.map((article) => {
        const date = article.publishedAt instanceof Date
          ? article.publishedAt
          : new Date(article.publishedAt);
        return date.getTime();
      }),
    );

    const age = now.getTime() - newest;
    const recency = 1 - Math.min(Math.max(age / safeDayLength, 0), 1);

    return {
      articles: group,
      coverage: publishers.size,
      feedHits: feeds.size,
      engagement,
      prominence,
      recency,
      publishedAt: new Date(newest),
    };
  });

  const maxCoverage = Math.max(1, ...raw.map((entry) => entry.coverage));
  const maxEngagement = Math.max(1, ...raw.map((entry) => entry.engagement));

  return raw
    .map((entry) => ({
      ...entry,
      // Coverage across distinct publishers is the core signal; engagement and
      // prominence are secondary boosts. Feed breadth is intentionally not
      // weighted: with only two providers it would be close to binary.
      score:
        0.5 * (entry.coverage / maxCoverage) +
        0.25 * (entry.engagement / maxEngagement) +
        0.15 * entry.prominence +
        0.1 * entry.recency,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.coverage - a.coverage ||
        b.publishedAt.getTime() - a.publishedAt.getTime(),
    );
}

function buildReason(group) {
  const parts = [];

  if (group.coverage >= 3) {
    parts.push(`Covered by ${group.coverage} outlets today`);
  }

  if (group.engagement > 0) {
    parts.push(`${group.engagement} points on Hacker News`);
  }

  if (!parts.length) {
    const named = [...new Set(group.articles.map((article) => article.feed))]
      .filter((feed) => feed !== 'gdelt')
      .map((feed) => FEED_LABELS[feed] || feed);

    if (named.length) parts.push(`Featured on ${named.slice(0, 3).join(' & ')}`);
  }

  if (!parts.length) parts.push('Today’s top story');

  return parts.join(' · ');
}

function pickRepresentative(group) {
  const direct = group.filter(
    (article) => DIRECT_FEEDS.has(article.feed) && /^https?:\/\//i.test(article.url || ''),
  );
  const withImage = group.filter((article) => article.image);

  return (
    direct.find((article) => article.image) ||
    direct[0] ||
    withImage[0] ||
    group[0]
  );
}

function toArticle(group) {
  const representative = pickRepresentative(group.articles);
  const image = group.articles.map((article) => article.image).find(Boolean) || null;
  const description = group.articles.map((article) => article.description).find(Boolean) || null;
  const publishedAt = representative.publishedAt instanceof Date
    ? representative.publishedAt
    : new Date(representative.publishedAt);

  return {
    title: stripPublisherSuffix(representative.title, representative.source),
    description,
    url: representative.url,
    image,
    source: representative.source,
    publishedAt: publishedAt.toISOString(),
    coverage: group.coverage,
    score: Number(group.score.toFixed(4)),
    reason: buildReason(group),
  };
}

module.exports = {
  normalizeTitle,
  jaccard,
  canonicalUrl,
  publisherKey,
  clusterArticles,
  scoreClusters,
  buildReason,
  toArticle,
  stripPublisherSuffix,
};
