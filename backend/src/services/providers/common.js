const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  trimValues: true,
});

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Extract plain text from a fast-xml-parser node, which may be a string,
 * a number, an array (repeated tags), or an object with a #text child.
 */
function textOf(value) {
  if (value == null) return '';
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = textOf(item);
      if (text) return text;
    }
    return '';
  }
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') return textOf(value['#text']);
  return '';
}

function stripHtml(value) {
  return textOf(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function domainFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
    return host || null;
  } catch {
    return null;
  }
}

/**
 * RSS/Atom helpers. The current providers (GDELT and Hacker News) return JSON,
 * but these are kept for permissively-licensed feeds (e.g. Wikinews, VOA,
 * government releases) that may be added later.
 */
function parseRss(xml) {
  const document = parser.parse(xml);
  const channel = document?.rss?.channel ?? document?.feed ?? {};
  return asArray(channel.item ?? channel.entry ?? []);
}

module.exports = {
  asArray,
  textOf,
  stripHtml,
  toDate,
  domainFromUrl,
  parseRss,
};
