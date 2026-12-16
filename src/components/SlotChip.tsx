import { Fragment, useRef, type ReactNode } from 'react';
import type { Slot } from '../content';
import { useInViewClass } from '../lib/motion';

/** Agenda chip, e.g. "09:30 · Opening keynote": every section reads like a slot in the programme. */
export function SlotChip({ slot, extra, className = '' }: { slot: Slot; extra?: string; className?: string }) {
  return (
    <p className={`slot ${className}`}>
      <span className="slot-time">{slot.time}</span>
      <span className="slot-label">{slot.label}</span>
      {extra && <span className="slot-extra">{extra}</span>}
    </p>
  );
}

/**
 * Section heading: the agenda chip, then the title. A text title is split into words that flip up
 * in 3D, one after the other, when it scrolls into view (CSS, see .section-title[data-words]).
 */
export function SectionHead({ slot, id, children, className = '' }: { slot: Slot; id: string; children: ReactNode; className?: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useInViewClass(title, { threshold: 0.35 });
  const words = typeof children === 'string' ? children.split(' ') : null;
  return (
    <div className={`section-head ${className}`}>
      <div data-reveal className="section-kicker">
        <SlotChip slot={slot} />
      </div>
      <h2 ref={title} id={id} className="section-title" data-words={words ? '' : undefined} data-reveal={words ? undefined : ''}>
        {words
          ? words.map((word, index) => (
              <Fragment key={index}>
                {index > 0 && ' '}
                <span className="tw">
                  <span className="tw-in" style={{ ['--i' as string]: index }}>
                    {word}
                  </span>
                </span>
              </Fragment>
            ))
          : children}
      </h2>
    </div>
  );
}
