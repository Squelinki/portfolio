import { useEffect, useRef } from 'react';
import { offstage, type OffStageIcon, type Tone } from '../content';
import { SectionHead } from './SlotChip';
import { Backstage } from './Backstage';

const TONES: Tone[] = ['coral', 'ice', 'paper', 'blue'];

function Icon({ name }: { name: OffStageIcon }) {
  switch (name) {
    case 'theatre':
      return (
        <svg viewBox="0 0 96 72" className="icon icon-theatre" aria-hidden="true">
          <g className="mask-a">
            <path d="M10 12c10-5 24-5 34 0v18c0 12-8 21-17 21S10 42 10 30z" fill="currentColor" />
            <ellipse cx="20" cy="24" rx="4" ry="2.6" className="cut" />
            <ellipse cx="34" cy="24" rx="4" ry="2.6" className="cut" />
            <path d="M18 34c5 6 13 6 18 0" className="cut-stroke" />
          </g>
          <g className="mask-b">
            <path d="M48 18c10-5 24-5 34 0v18c0 12-8 21-17 21S48 48 48 36z" fill="currentColor" opacity="0.55" />
            <ellipse cx="58" cy="30" rx="4" ry="2.6" className="cut" />
            <ellipse cx="72" cy="30" rx="4" ry="2.6" className="cut" />
            <path d="M57 46c5-6 13-6 18 0" className="cut-stroke" />
          </g>
        </svg>
      );
    case 'tennis':
      return (
        <svg viewBox="0 0 96 72" className="icon icon-tennis" aria-hidden="true">
          <ellipse cx="48" cy="66" rx="14" ry="3" className="shadow" />
          <g className="ball">
            <circle cx="48" cy="30" r="16" fill="currentColor" />
            <path d="M34 22c8 4 8 12 0 16M62 22c-8 4-8 12 0 16" className="seam" />
          </g>
        </svg>
      );
    case 'chess':
      return (
        <svg viewBox="0 0 96 72" className="icon icon-chess" aria-hidden="true">
          <g className="board">
            {Array.from({ length: 7 }, (_, col) => (
              <rect key={col} x={13 + col * 10} y="60" width="10" height="8" opacity={col % 2 ? 0.08 : 0.22} fill="currentColor" />
            ))}
          </g>
          <path
            className="knight"
            d="M38 58h22v-5H38zM41 53c0-7 3-11 7-15-4 0-8-1-9-5l9-12c7 1 13 7 13 17 0 6-2 11-4 15zM49 25a1.6 1.6 0 1 0 0.01 0"
            fill="currentColor"
          />
        </svg>
      );
    case 'travel':
      return (
        <svg viewBox="0 0 96 72" className="icon icon-travel" aria-hidden="true">
          <path d="M12 56C30 20 66 14 86 28" className="route" />
          <circle cx="12" cy="56" r="3.5" fill="currentColor" />
          <g className="plane">
            <path d="M0 0l14 5-14 5 3-5z" fill="currentColor" />
          </g>
        </svg>
      );
  }
}

/**
 * After hours: the Francofolies backstage reel, then interests as hand-placed cards (the little
 * icons play once when the cards show up, then on hover).
 */
export function OffStage() {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = list.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-in');
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="offstage" className="section offstage" aria-labelledby="offstage-title">
      <div className="shell">
        <SectionHead slot={offstage.slot} id="offstage-title">
          {offstage.title}
        </SectionHead>
        {offstage.reel.show !== false && <Backstage />}
        <ul ref={list} className="offstage-list">
          {offstage.items.map((item, index) => (
            <li
              key={item.title}
              className={`offstage-card tone-${TONES[index % TONES.length]}`}
              style={{ ['--tilt' as string]: `${[-2.5, 1.8, -1.2, 2.4][index % 4]}deg`, ['--d' as string]: `${index * 0.12}s` }}
              data-reveal
            >
              <Icon name={item.icon} />
              <h3 className="offstage-title">{item.title}</h3>
              <p className="offstage-text">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
