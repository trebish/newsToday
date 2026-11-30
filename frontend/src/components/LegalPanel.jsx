import { useEffect, useRef } from 'react';

export const LEGAL_SECTIONS = [
  { id: 'about', label: 'About & attribution' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'terms', label: 'Terms' },
  { id: 'takedown', label: 'Takedown' },
];

// Replace these before publishing. See README → "Before you launch".
const CONTACT_EMAIL = 'hello@example.com';
const OPERATOR = 'newsToday';

const CONTENT = {
  about: (
    <>
      <p>
        {OPERATOR} shows the news story that the most publishers covered today. It ranks
        English-language stories by how many distinct outlets carried them, boosted by
        engagement on Hacker News.
      </p>
      <p>
        Coverage data comes from the{' '}
        <a href="https://www.gdeltproject.org/" target="_blank" rel="noreferrer">
          GDELT Project
        </a>
        . Any use of GDELT data must cite the project and link to gdeltproject.org.
        Engagement signals come from the{' '}
        <a href="https://news.ycombinator.com/" target="_blank" rel="noreferrer">
          Hacker News
        </a>{' '}
        API.
      </p>
      <p>
        This site does not host article text, images, or full content. Every card links
        directly to the original publisher. “Most covered” is a coverage and engagement
        proxy, not a count of actual readers.
      </p>
      <p>
        {OPERATOR} is not affiliated with, endorsed by, or sponsored by the GDELT Project,
        Y Combinator, Hacker News, or any publisher whose work is linked to here.
      </p>
    </>
  ),

  privacy: (
    <>
      <p>
        {OPERATOR} has no accounts, no advertising, and no third-party analytics or
        tracking cookies.
      </p>
      <p>
        Our server keeps short-lived request logs — IP address, user agent, timestamp,
        and requested path — to keep the service running, prevent abuse, and enforce rate
        limits. We process this data on the basis of our legitimate interest in operating
        a secure service, and we keep it only as long as needed for those purposes.
      </p>
      <p>
        If you are in the European Economic Area or the UK, you have the right to request
        access to, correction of, or deletion of your personal data, to object to its
        processing, and to lodge a complaint with your local data protection authority.
        To exercise any of these rights, email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        Clicking a story takes you to a third-party publisher’s website, which has its own
        privacy policy and cookies. We do not control those sites.
      </p>
    </>
  ),

  terms: (
    <>
      <p>
        {OPERATOR} is provided “as is” and “as available”, without warranties of any kind.
        We do not guarantee that the ranking is accurate, complete, or current, or that
        the service will be uninterrupted.
      </p>
      <p>
        You may use the site for personal, lawful purposes. You may not scrape it
        aggressively, circumvent rate limits, attempt to disrupt it, or use it to
        infringe the rights of others.
      </p>
      <p>
        Headlines and links point to content owned by third-party publishers. We do not
        control, endorse, or take responsibility for that content. Your use of a
        publisher’s site is governed by that publisher’s terms.
      </p>
      <p>
        To the fullest extent permitted by law, {OPERATOR} is not liable for any indirect,
        incidental, or consequential damages arising from your use of the site.
      </p>
      <p>
        We may change these terms or the service at any time. Continued use after a change
        means you accept the updated terms.
      </p>
    </>
  ),

  takedown: (
    <>
      <p>
        {OPERATOR} links to articles published elsewhere; it does not host or reproduce
        article text, images, or video.
      </p>
      <p>
        If you own the rights to material that appears here and believe a headline, link,
        or excerpt should be removed, email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the URL on this site,
        the material concerned, and a statement that you are authorised to act for the
        rights holder. We aim to respond promptly and will remove or amend the link where
        appropriate.
      </p>
    </>
  ),
};

export default function LegalPanel({ section, onSelect, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', handleKeyDown);
    closeRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const current = LEGAL_SECTIONS.find((item) => item.id === section) ?? LEGAL_SECTIONS[0];

  return (
    <div
      className="legal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="legal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-title"
      >
        <header className="legal-header">
          <h2 id="legal-title">{current.label}</h2>
          <button
            ref={closeRef}
            type="button"
            className="legal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </header>

        <nav className="legal-tabs" aria-label="Legal sections">
          {LEGAL_SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === current.id ? 'is-active' : undefined}
              aria-current={item.id === current.id ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="legal-body">{CONTENT[current.id]}</div>
      </section>
    </div>
  );
}
