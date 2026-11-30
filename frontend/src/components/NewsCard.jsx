function formatPublished(publishedAt) {
  if (!publishedAt) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(publishedAt));
}

export default function NewsCard({ article }) {
  const { title, description, url, source, publishedAt, reason } = article;
  const published = formatPublished(publishedAt);

  return (
    <article className="news-card">
      <div className="news-content">
        <p className="news-source">
          {source}
          {published ? ` • ${published}` : ''}
        </p>
        {reason && <p className="news-reason">{reason}</p>}
        <h2>{title}</h2>
        {description && <p className="news-description">{description}</p>}
        <a className="news-link" href={url} target="_blank" rel="noreferrer">
          Read the full story →
        </a>
      </div>
    </article>
  );
}
