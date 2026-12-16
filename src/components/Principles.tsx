import { useRef } from 'react';
import { principles, type Tone } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { SectionHead } from './SlotChip';

const TONES: Tone[] = ['ice', 'blue', 'coral', 'ink'];

/**
 * House rules: cards that stack on top of each other while scrolling (CSS sticky).
 * With GSAP, the card underneath shrinks and dims as the next one arrives.
 */
export function Principles() {
  const root = useRef<HTMLElement>(null);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-rule]');
      cards.forEach((card, index) => {
        const next = cards[index + 1];
        if (!next) return;
        gsap.to(card.querySelector('[data-rule-inner]'), {
          scale: 0.94,
          opacity: 0.55,
          ease: 'none',
          scrollTrigger: { trigger: next, start: 'top 85%', end: 'top 30%', scrub: true },
        });
      });
    });
    return () => mm.revert();
  }, root);

  return (
    <section ref={root} id="principles" className="section principles" aria-labelledby="principles-title">
      <div className="shell">
        <SectionHead slot={principles.slot} id="principles-title">
          {principles.title}
        </SectionHead>
        <ol className="rules">
          {principles.items.map((item, index) => (
            <li key={item.title} data-rule className={`rule tone-${TONES[index % TONES.length]}`} style={{ ['--i' as string]: index }}>
              <div data-rule-inner className="rule-inner">
                <div className="rule-meta">
                  <span className="rule-no">{String(index + 1).padStart(2, '0')}</span>
                  <span className="rule-tag">House rule</span>
                </div>
                <h3 className="rule-title">{item.title}</h3>
                <p className="rule-text">{item.text}</p>
                <span className="rule-tape" aria-hidden="true" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
