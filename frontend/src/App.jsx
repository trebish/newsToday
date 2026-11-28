import { useCallback, useEffect, useState } from 'react';
import NewsCard from './components/NewsCard';
import Loading from './components/Loading';
import ErrorMessage from './components/ErrorMessage';
import './App.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export default function App() {
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
    } catch (err) {
      setError(err.message || 'Something went wrong while loading the news.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  return (
    <main className="app">
      <header className="app-header">
        <p className="eyebrow">Today’s top story</p>
        <h1>Most Popular News Today</h1>
        <button className="refresh-button" onClick={loadNews} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {loading && <Loading />}
      {!loading && error && <ErrorMessage message={error} onRetry={loadNews} />}
      {!loading && !error && article && <NewsCard article={article} />}
      {!loading && !error && !article && (
        <p className="empty-state">No news stories are available right now.</p>
      )}

      <footer className="app-footer">
        <p>Powered by NewsAPI or demo data. Updated when you refresh.</p>
      </footer>
    </main>
  );
}
