import { useRef, useState } from 'react';
import { experience, isVisibleAnchor } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { useInViewClass } from '../lib/motion';
import { SectionHead } from './SlotChip';

/** Earlier, shorter jobs as small cards that flip up one after the other ("Opening acts"). */
function OpeningActs() {
  const box = useRef<HTMLDivElement>(null);
  useInViewClass(box, { threshold: 0.2 });
  return (
    <div ref={box} className="openers">
      <div className="openers-head">
        <h3 className="openers-title">{experience.openersTitle}</h3>
        <p className="openers-note">{experience.openersNote}</p>
      </div>
      <ol className="openers-grid">
        {experience.openers.map((act, index) => (
          <li key={act.org} className="opener" style={{ ['--i' as string]: index }}>
            <p className="opener-period">{act.period}</p>
            <p className="opener-org">{act.org}</p>
            <p className="opener-role">{act.role}</p>
            <p className="opener-text">{act.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Experience as a tour poster: one row per stop, opened like an accordion, then the opening acts. */
export function Experience() {
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<number | null>(0);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.utils.toArray<HTMLElement>('[data-stop]').forEach((row) => {
        gsap.fromTo(
          row,
          { clipPath: 'inset(0% 100% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.1,
            ease: 'expo.out',
            clearProps: 'clipPath',
            scrollTrigger: { trigger: row, start: 'top 88%', once: true },
          },
        );
      });
    });
    return () => mm.revert();
  }, root);

  return (
    <section ref={root} id="experience" className="section experience" aria-labelledby="experience-title">
      <div className="shell">
        <SectionHead slot={experience.slot} id="experience-title">
          {experience.title}
        </SectionHead>
        <p className="experience-hint" data-reveal>
          {experience.hint}
        </p>

        <ol className="tour">
          {experience.stops.map((stop, index) => {
            const isOpen = open === index;
            const panelId = `stop-panel-${index}`;
            return (
              <li key={stop.org} data-stop className={`stop ${isOpen ? 'is-open' : ''} ${stop.current ? 'is-current' : ''}`}>
                <h3 className="stop-heading">
                  <button type="button" className="stop-button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpen(isOpen ? null : index)}>
                    <span className="stop-period">{stop.period}</span>
                    <span className="stop-org">
                      {stop.org}
                      {stop.current && <span className="stop-now">{experience.nowLabel}</span>}
                    </span>
                    <span className="stop-city">{stop.city}</span>
                    <span className="stop-role">{stop.role}</span>
                    <span className="stop-toggle" aria-hidden="true" />
                  </button>
                </h3>
                <div id={panelId} className="stop-panel" role="region" aria-label={`${stop.org}: details`}>
                  <div className="stop-panel-inner">
                    <ul className="stop-points">
                      {stop.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                    {stop.link?.label && stop.link.href && isVisibleAnchor(stop.link.href) && (
                      <a className="stop-link" href={stop.link.href}>
                        {stop.link.label} <span aria-hidden="true">↓</span>
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <OpeningActs />
      </div>
    </section>
  );
}
