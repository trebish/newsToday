export default function NewsCard({ article }) {
  const { title, description, url, image, source, publishedAt } = article;
  const published = publishedAt ? new Date(publishedAt).toLocaleString() : '';

  return (
    <article className="news-card">
      {image && (
        <img className="news-image" src={image} alt="" loading="lazy" />
      )}
      <div className="news-content">
        <p className="news-source">
          {source}
          {published ? ` • ${published}` : ''}
        </p>
        <h2>{title}</h2>
        {description && <p className="news-description">{description}</p>}
        <a className="news-link" href={url} target="_blank" rel="noreferrer">
          Read the full story →
        </a>
      </div>
    </article>
  );
}
