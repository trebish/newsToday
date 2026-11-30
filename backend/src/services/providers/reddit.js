/**
 * Reddit provider stub.
 *
 * Reddit's public JSON endpoints return 403/429 from datacenter IPs (Render),
 * so Reddit is disabled by default. To enable it later:
 *
 * 1. Create a Reddit "script" app at https://www.reddit.com/prefs/apps.
 * 2. Set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET.
 * 3. Implement the OAuth token request:
 *    POST https://www.reddit.com/api/v1/access_token
 *      auth: { username: clientId, password: clientSecret }
 *      body: { grant_type: 'client_credentials' }
 * 4. Fetch top-of-day listings, e.g.:
 *    GET https://oauth.reddit.com/r/news/top?t=day&limit=50
 *      headers: { Authorization: `Bearer ${token}` }
 * 5. Map posts to the shared provider shape (url, title, score → engagement).
 */

function isEnabled() {
  return Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET);
}

async function fetchReddit() {
  if (!isEnabled()) return [];

  // Credentials are present, but the OAuth implementation is intentionally
  // out of scope for this change.
  console.debug('[reddit] credentials found, but the provider is not implemented yet');
  return [];
}

module.exports = { fetchReddit, isEnabled };
