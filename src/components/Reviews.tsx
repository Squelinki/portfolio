import { useId, useRef, useState } from 'react';
import { reviews, type Review } from '../content';
import { useInViewClass, useTilt } from '../lib/motion';
import { withAccent } from '../lib/text';
import { SectionHead } from './SlotChip';

/** Opening quotation marks in the CV gradient (drawn, so they look the same with every font). */
function QuoteMark() {
  const id = `quote-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="review-glyph" viewBox="0 0 98 76" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#4f8bf9" />
          <stop offset="0.45" stopColor="#8579d3" />
          <stop offset="0.75" stopColor="#c3639c" />
          <stop offset="1" stopColor="#ff4f6e" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M4 54C4 30 18 12 40 6l3 8c-13 6-19 14-20 20A20 20 0 1 1 4 54zM56 54c0-24 14-42 36-48l3 8c-13 6-19 14-20 20A20 20 0 1 1 56 54z"
      />
    </svg>
  );
}

/**
 * One recommendation, as a press cutting taped to the backstage wall. It tilts in 3D under the
 * mouse; a translated quote turns over (3D flip) to show the original text. The button sits
 * outside the turning part, so it stays easy to click in every browser.
 */
function ReviewCard({ item, index }: { item: Review; index: number }) {
  const card = useRef<HTMLElement>(null);
  const [original, setOriginal] = useState(false);
  useTilt(card, 5);
  const translated = Boolean(item.original);

  return (
    <figure ref={card} className={`review tone-${item.tone}`} style={{ ['--i' as string]: index }} data-flipped={original ? 'true' : 'false'}>
      <span className="review-tape" aria-hidden="true" />
      <div className="review-top">
        <QuoteMark />
        <span className="review-label">{reviews.label}</span>
      </div>
      <div className="review-body">
        <div className="review-faces">
          <blockquote className="review-face review-front" aria-hidden={original || undefined}>
            <p>{withAccent(item.quote, 'review-hl')}</p>
          </blockquote>
          {item.original && (
            <blockquote className="review-face review-back" lang={item.originalLang} aria-hidden={!original || undefined}>
              <p>{withAccent(item.original, 'review-hl')}</p>
            </blockquote>
          )}
        </div>
      </div>
      <figcaption className="review-foot">
        <span className="review-avatar" aria-hidden="true">
          {item.initials}
        </span>
        <span className="review-who">
          <span className="review-name">{item.name}</span>
          <span className="review-role">{item.role}</span>
          <span className="review-context">
            {item.context} · {item.date}
            {translated && ` · ${reviews.translated}`}
          </span>
        </span>
        {translated && (
          <button type="button" className="review-flip" onClick={() => setOriginal((value) => !value)}>
            {original ? reviews.showTranslation : reviews.showOriginal}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** "Heard backstage": two recommendations from my LinkedIn profile, dealt onto the wall as the section scrolls in. */
export function Reviews() {
  const grid = useRef<HTMLDivElement>(null);
  useInViewClass(grid, { threshold: 0.2 });

  return (
    <section id="reviews" className="section reviews" aria-labelledby="reviews-title">
      <div className="shell">
        <SectionHead slot={reviews.slot} id="reviews-title">
          {reviews.title}
        </SectionHead>
        <p className="reviews-intro" data-reveal>
          {reviews.intro}
        </p>
        <div ref={grid} className="reviews-grid">
          {reviews.items.map((item, index) => (
            <ReviewCard key={item.name} item={item} index={index} />
          ))}
        </div>
        <p className="reviews-more" data-reveal>
          <a href={reviews.moreHref} target="_blank" rel="noopener noreferrer">
            {reviews.more} <span aria-hidden="true">↗</span>
          </a>
        </p>
      </div>
    </section>
  );
}
