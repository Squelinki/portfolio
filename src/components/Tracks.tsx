import { useEffect, useRef, type ReactElement, type RefObject } from 'react';
import { tracks, type Track, type TrackIcon } from '../content';
import { useInViewClass, useScrollProgress, useTilt } from '../lib/motion';
import { SectionHead } from './SlotChip';

/** Small line icons, one per track. */
function Icon({ name }: { name: TrackIcon }) {
  const paths: Record<TrackIcon, ReactElement> = {
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3.5 7l8.5 6 8.5-6" />
      </>
    ),
    web: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3.2 3.6 3.2 14.4 0 18M12 3c-3.2 3.6-3.2 14.4 0 18" />
      </>
    ),
    social: (
      <>
        <path d="M4 5h16v11H10l-5 4v-4H4z" />
        <path d="M8.5 9.5h7M8.5 12.5h4.5" />
      </>
    ),
    stage: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
      </>
    ),
    chart: <path d="M3 21h18M6 17v-5M11 17V6M16 17v-3M20 17V9" />,
    chip: (
      <>
        <rect x="7" y="7" width="10" height="10" rx="1.5" />
        <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
      </>
    ),
  };
  return (
    <svg className="track-icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

/**
 * Distance from each card's centre to the centre of the grid (--dx, --dy), so the CSS can start
 * with all the cards stacked in the middle like a deck, then deal them to their place.
 */
function useDealOffsets(grid: RefObject<HTMLUListElement | null>) {
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const measure = () => {
      const cx = el.clientWidth / 2;
      const cy = el.clientHeight / 2;
      Array.from(el.children).forEach((child) => {
        const item = child as HTMLElement;
        item.style.setProperty('--dx', `${(cx - (item.offsetLeft + item.offsetWidth / 2)).toFixed(1)}px`);
        item.style.setProperty('--dy', `${(cy - (item.offsetTop + item.offsetHeight / 2)).toFixed(1)}px`);
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => ro.disconnect();
  }, [grid]);
}

const TILTS = [-9, 6, -4, 8, -6, 3];

function TrackCard({ track, index }: { track: Track; index: number }) {
  const wrap = useRef<HTMLLIElement>(null);
  const front = useRef<HTMLDivElement>(null);
  useInViewClass(wrap, { threshold: 0.3 });
  useTilt(front, 6);
  const number = String(index + 1).padStart(2, '0');

  return (
    <li ref={wrap} className="track-wrap" style={{ ['--i' as string]: index, ['--rz' as string]: `${TILTS[index % TILTS.length]}deg` }}>
      <div className={`track-card tone-${track.tone}`}>
        <div ref={front} className="track-front">
          <div className="track-meta">
            <span className="track-no">
              {tracks.label} {number}
            </span>
            <Icon name={track.icon} />
          </div>
          <h3 className="track-title">{track.title}</h3>
          <p className="track-text">{track.text}</p>
          <ul className="track-tags" aria-label="Tools">
            {track.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
          <span className="track-glare" aria-hidden="true" />
        </div>
        <div className="track-back" aria-hidden="true">
          <span className="track-back-label">{tracks.label}</span>
          <span className="track-back-no">{number}</span>
          <span className="track-back-label">ST · Paris</span>
        </div>
      </div>
    </li>
  );
}

/**
 * What I work on, as six "tracks" of the programme. On large screens the cards start stacked
 * face down like a deck and are dealt, face up, into the grid as the section scrolls into view;
 * on phones each card flips over as it arrives. Without motion, it is a plain grid.
 */
export function Tracks() {
  const grid = useRef<HTMLUListElement>(null);
  useScrollProgress(grid, { start: 0.95, end: 0.4 });
  useDealOffsets(grid);

  return (
    <section id="tracks" className="section tracks" aria-labelledby="tracks-title">
      <div className="shell">
        <SectionHead slot={tracks.slot} id="tracks-title">
          {tracks.title}
        </SectionHead>
        <p className="tracks-intro" data-reveal>
          {tracks.intro}
        </p>
        <ul ref={grid} className="tracks-grid">
          {tracks.items.map((track, index) => (
            <TrackCard key={track.title} track={track} index={index} />
          ))}
        </ul>
      </div>
    </section>
  );
}
