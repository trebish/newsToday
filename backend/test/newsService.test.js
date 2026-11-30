const test = require('node:test');
const assert = require('node:assert/strict');

test('NEWS_PROVIDER=mock returns demo data with degraded metadata', async () => {
  const previous = process.env.NEWS_PROVIDER;
  process.env.NEWS_PROVIDER = 'mock';

  try {
    const { fetchTopNews } = require('../src/services/newsService');
    const { articles, meta } = await fetchTopNews(1);

    assert.equal(articles.length, 1);
    assert.equal(meta.mock, true);
    assert.equal(meta.degraded, true);
    assert.deepEqual(meta.providers, ['mock']);
    assert.ok(articles[0].reason);
  } finally {
    if (previous === undefined) delete process.env.NEWS_PROVIDER;
    else process.env.NEWS_PROVIDER = previous;
  }
});
