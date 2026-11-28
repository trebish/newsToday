const NodeCache = require('node-cache');

const ttl = Number(process.env.CACHE_TTL_SECONDS || 600);

const cache = new NodeCache({
  stdTTL: ttl,
  checkperiod: Math.max(60, Math.floor(ttl / 2)),
});

module.exports = cache;
