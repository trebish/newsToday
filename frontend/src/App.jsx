import { useCallback, useEffect, useState } from 'react';
import NewsCard from './components/NewsCard';
import Loading from './components/Loading';
import ErrorMessage from './components/ErrorMessage';
import LegalPanel, { LEGAL_SECTIONS } from './components/LegalPanel';
import './App.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const PROVIDER_LABELS = {
  gdelt: 'GDELT',
  hackerNews: 'Hacker News',
  mock: 'demo data',
};

const FALLBACK_ATTRIBUTION = {
  name: 'GDELT Project',
  url: 'https://www.gdeltproject.org/',
};

function formatAsOf(iso) {
  if (!iso) return null;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function App() {
  const [article, setArticle] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [legal, setLegal] = useState(null);

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE}/api/top?limit=1`);
      if (!response.ok) {
        throw new Error('Unable to load the latest news.');
      }

      const data = await response.json();
      setArticle(data.articles?.[0] ?? null);
      setMeta(data.meta ?? null);
    } catch (err) {
      setError(err.message || 'Something went wrong while loading the news.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const closeLegal = useCallback(() => setLegal(null), []);

  const asOf = formatAsOf(meta?.asOf);
  const attribution = meta?.attribution || FALLBACK_ATTRIBUTION;
  const providers =
    meta?.providers
      ?.map((provider) => PROVIDER_LABELS[provider] || provider)
      .join(', ') || 'live news sources';

  return (
    <main className="app">
      <header className="app-header">
        <p className="eyebrow">Today’s most covered story</p>
        <h1>Most Popular News Today</h1>
        {meta && (
          <p className="app-meta">
            {meta.date} · {meta.timezone}
            {asOf ? ` · as of ${asOf}` : ''}
          </p>
        )}
        <button className="refresh-button" onClick={loadNews} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {meta?.degraded && (
        <p className="degraded-notice" role="status">
          Live sources are unavailable — showing{' '}
          {meta.mock ? 'demo data' : 'the last good result'}.
        </p>
      )}

      {!meta?.degraded && meta?.partial && (
        <p className="degraded-notice" role="status">
          Coverage data is unavailable right now — showing Hacker News stories only.
        </p>
      )}

      {loading && <Loading />}
      {!loading && error && <ErrorMessage message={error} onRetry={loadNews} />}
      {!loading && !error && article && <NewsCard article={article} />}
      {!loading && !error && !article && (
        <p className="empty-state">No news stories are available right now.</p>
      )}

      <footer className="app-footer">
        <p>
          Ranked from {providers}. Updated when you refresh.
        </p>
        <p className="app-attribution">
          Coverage data from{' '}
          <a href={attribution.url} target="_blank" rel="noreferrer">
            {attribution.name}
          </a>
          . Headlines link to the original publisher.
        </p>
        <nav className="legal-nav" aria-label="About and legal">
          {LEGAL_SECTIONS.map((item) => (
            <button key={item.id} type="button" onClick={() => setLegal(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
      </footer>

      {legal && (
        <LegalPanel section={legal} onSelect={setLegal} onClose={closeLegal} />
      )}
    </main>
  );
}
