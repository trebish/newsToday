const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSeenDate } = require('../src/services/providers/gdelt');
const { mapHit, isNonNewsDomain } = require('../src/services/providers/hackerNews');
const { parseRss, textOf, stripHtml } = require('../src/services/providers/common');

test('parseRss handles a single and multiple items', () => {
  const one = '<?xml version="1.0"?><rss><channel><item><title>A</title></item></channel></rss>';
  const two =
    '<?xml version="1.0"?><rss><channel><item><title>A</title></item><item><title>B</title></item></channel></rss>';

  assert.equal(parseRss(one).length, 1);
  assert.equal(parseRss(two).length, 2);
});

test('textOf and stripHtml handle CDATA-like nodes', () => {
  assert.equal(textOf({ '#text': 'Hello' }), 'Hello');
  assert.equal(textOf([{ '#text': '' }, { '#text': 'World' }]), 'World');
  assert.equal(stripHtml({ '#text': '<p>Hello <b>world</b></p>' }), 'Hello world');
});

test('parseSeenDate parses GDELT timestamps', () => {
  const date = parseSeenDate('20261128T194500Z');
  assert.equal(date.toISOString(), '2026-11-28T19:45:00.000Z');
  assert.equal(parseSeenDate('not-a-date'), null);
});

test('mapHit maps Hacker News points and falls back to the item URL', () => {
  const hit = {
    title: 'Show HN: Thing',
    url: 'https://example.com/thing',
    objectID: '123',
    points: 42,
    created_at: '2026-11-28T10:00:00Z',
  };

  const parsed = mapHit(hit, 0);
  assert.equal(parsed.engagement, 42);
  assert.equal(parsed.domain, 'example.com');
  assert.equal(parsed.feed, 'hackerNews');
  assert.equal(parsed.image, null);
  assert.equal(parsed.description, null);

  const fallback = mapHit({ ...hit, url: null }, 1);
  assert.equal(fallback.url, 'https://news.ycombinator.com/item?id=123');
});

test('isNonNewsDomain filters social and code hosts', () => {
  assert.equal(isNonNewsDomain('twitter.com'), true);
  assert.equal(isNonNewsDomain('mobile.twitter.com'), true);
  assert.equal(isNonNewsDomain('github.com'), true);
  assert.equal(isNonNewsDomain('bsky.app'), true);
  assert.equal(isNonNewsDomain('bbc.com'), false);
  assert.equal(isNonNewsDomain(null), false);
});
