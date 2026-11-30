const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTitle,
  jaccard,
  canonicalUrl,
  publisherKey,
  clusterArticles,
  scoreClusters,
  buildReason,
  toArticle,
} = require('../src/services/rank');

function article(overrides = {}) {
  return {
    title: 'Magnitude 5 earthquake hits Los Angeles area',
    url: 'https://example.com/story',
    image: null,
    source: 'Example News',
    domain: 'example.com',
    description: null,
    publishedAt: new Date('2026-11-28T10:00:00Z'),
    feed: 'gdelt',
    position: 0,
    engagement: null,
    ...overrides,
  };
}

const SCORE_OPTIONS = {
  now: new Date('2026-11-28T12:00:00Z'),
  dayLength: 24 * 60 * 60 * 1000,
};

test('normalizeTitle strips the publisher suffix and stopwords', () => {
  const tokens = normalizeTitle(
    'Magnitude 5 earthquake hits Los Angeles area - The Guardian',
    'The Guardian',
  );

  assert.ok(tokens.has('earthquake'));
  assert.ok(tokens.has('angeles'));
  assert.ok(!tokens.has('guardian'));
  assert.ok(!tokens.has('the'));
});

test('jaccard measures token overlap', () => {
  const a = new Set(['a', 'b', 'c']);
  const b = new Set(['b', 'c', 'd']);

  assert.equal(jaccard(a, b), 0.5);
  assert.equal(jaccard(a, new Set()), 0);
});

test('canonicalUrl removes tracking params and www', () => {
  assert.equal(
    canonicalUrl('https://www.example.com/story/?utm_source=x&utm_medium=y'),
    canonicalUrl('https://example.com/story'),
  );
});

test('publisherKey normalizes domains and publisher names', () => {
  assert.equal(
    publisherKey('https://www.theguardian.com/world/story'),
    publisherKey('The Guardian'),
  );
  assert.equal(publisherKey('bbc.co.uk'), publisherKey('BBC'));
});

test('near-duplicate headlines are clustered, unrelated ones are not', () => {
  const quakeA = article({
    title: 'Magnitude 5 earthquake hits Los Angeles area',
    url: 'https://a.com/quake',
    domain: 'a.com',
  });
  const quakeB = article({
    title: '5.0 magnitude earthquake strikes Los Angeles area',
    url: 'https://b.com/quake',
    domain: 'b.com',
  });
  const parade = article({
    title: "Macy's Thanksgiving Day Parade kicks off after postponement",
    url: 'https://c.com/parade',
    domain: 'c.com',
  });

  const clusters = clusterArticles([quakeA, quakeB, parade]);

  assert.equal(clusters.length, 2);
  const quakeCluster = clusters.find((group) => group.length === 2);
  assert.ok(quakeCluster);
  assert.deepEqual(
    quakeCluster.map((entry) => entry.url).sort(),
    ['https://a.com/quake', 'https://b.com/quake'],
  );
});

test('articles with the same canonical URL are clustered even with different titles', () => {
  const first = article({
    title: 'One headline',
    url: 'https://example.com/story?utm_source=a',
  });
  const second = article({
    title: 'Completely different headline',
    url: 'https://www.example.com/story/?utm_medium=b',
  });

  assert.equal(clusterArticles([first, second]).length, 1);
});

test('higher coverage ranks first', () => {
  const single = [article({ title: 'Alpha beta gamma delta', domain: 'a.com' })];
  const covered = [
    article({ title: 'Alpha beta gamma delta', domain: 'a.com' }),
    article({ title: 'Alpha beta gamma delta', domain: 'b.com' }),
    article({ title: 'Alpha beta gamma delta', domain: 'c.com' }),
  ];

  const ranked = scoreClusters([single, covered], SCORE_OPTIONS);

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].coverage, 3);
  assert.ok(ranked[0].score > ranked[1].score);
});

test('coverage outweighs raw Hacker News engagement', () => {
  const covered = [
    article({ title: 'Alpha beta gamma delta', domain: 'a.com' }),
    article({ title: 'Alpha beta gamma delta', domain: 'b.com' }),
    article({ title: 'Alpha beta gamma delta', domain: 'c.com' }),
  ];
  const viral = [
    article({ title: 'Zeta eta theta iota', domain: 'd.com', engagement: 5000 }),
  ];

  const ranked = scoreClusters([viral, covered], SCORE_OPTIONS);

  assert.equal(ranked[0].coverage, 3);
  assert.equal(ranked[0].engagement, 0);
});

test('related publisher names contribute to coverage', () => {
  const single = [
    article({ title: 'Alpha beta gamma delta', domain: 'a.com', relatedSources: [] }),
  ];
  const related = [
    article({
      title: 'Alpha beta gamma delta',
      domain: 'a.com',
      relatedSources: ['BBC', 'CNN', 'Reuters'],
    }),
  ];

  const ranked = scoreClusters([single, related], SCORE_OPTIONS);

  assert.equal(ranked[0].coverage, 4);
});

test('buildReason explains coverage and engagement', () => {
  const group = {
    coverage: 37,
    engagement: 905,
    articles: [article({ feed: 'gdelt' }), article({ feed: 'hackerNews' })],
  };

  const reason = buildReason(group);

  assert.match(reason, /Covered by 37 outlets today/);
  assert.match(reason, /905 points on Hacker News/);
  assert.doesNotMatch(reason, /Featured on/);
});

test('buildReason falls back when there is no coverage or engagement', () => {
  assert.equal(
    buildReason({ coverage: 1, engagement: 0, articles: [article({ feed: 'hackerNews' })] }),
    'Featured on Hacker News',
  );
  assert.equal(
    buildReason({ coverage: 1, engagement: 0, articles: [article({ feed: 'gdelt' })] }),
    'Today’s top story',
  );
});

test('toArticle exposes a direct publisher URL and no image or description', () => {
  const ranked = scoreClusters(
    [[
      article({
        title: 'Story headline',
        url: 'https://theguardian.com/story',
        domain: 'theguardian.com',
      }),
    ]],
    SCORE_OPTIONS,
  );

  const output = toArticle(ranked[0]);

  assert.equal(output.url, 'https://theguardian.com/story');
  assert.equal(output.source, 'Example News');
  assert.equal(output.image, null);
  assert.equal(output.description, null);
  assert.ok(output.reason);
  assert.equal(typeof output.score, 'number');
});
