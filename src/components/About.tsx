import { Fragment, useEffect, useMemo, useRef } from 'react';
import { picture } from 'virtual:media';
import { about, site } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { splitWords } from '../lib/text';
import { SlotChip } from './SlotChip';

const FLAP_CHARS = '0123456789KM+';
/** The portrait: the same photo as the 3D badge, here as a real image that Google ties to the name. */
const portrait = picture(site.portrait);
const CELLS = 4;

/** Split-flap board (like a departures board): the numbers flip into place when it comes into view. */
function SplitFlapBoard() {
  const board = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = board.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cells = Array.from(el.querySelectorAll<HTMLElement>('[data-flap]'));
    const timers: number[] = [];
    cells.forEach((cell) => {
      if (cell.dataset.final !== ' ') cell.firstElementChild!.textContent = ' ';
    });

    const run = () => {
      cells.forEach((cell, index) => {
        const final = cell.dataset.final ?? ' ';
        if (final === ' ') return;
        const row = Number(cell.dataset.row);
        const col = Number(cell.dataset.col);
        const glyph = cell.firstElementChild as HTMLElement;
        const steps = 9 + ((index * 7) % 6);
        let step = 0;
        const tick = () => {
          step++;
          const done = step >= steps;
          glyph.textContent = done ? final : FLAP_CHARS[(index * 3 + step * 5) % FLAP_CHARS.length];
          cell.classList.remove('is-flip');
          void cell.offsetWidth; // restart the CSS flip animation
          cell.classList.add('is-flip');
          if (!done) timers.push(window.setTimeout(tick, 58));
        };
        timers.push(window.setTimeout(tick, 250 + row * 220 + col * 80));
      });
      el.classList.add('is-live');
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <div ref={board} className="flapboard" data-reveal>
      <div className="flapboard-head">
        <span>{about.boardTitle}</span>
        <span className="flapboard-led" aria-hidden="true">
          <span className="live-dot" /> Live
        </span>
      </div>
      <ul className="flapboard-rows">
        {about.stats.map((stat, row) => {
          const chars = stat.value.padStart(CELLS, ' ').slice(-CELLS).split('');
          return (
            <li key={stat.label} className="flap-row">
              <span className="sr-only">
                {stat.value} {stat.label}
              </span>
              <span className="flap-cells" aria-hidden="true">
                {chars.map((char, col) => (
                  <span key={col} className="flap" data-flap data-final={char} data-row={row} data-col={col}>
                    <span className="flap-glyph">{char}</span>
                  </span>
                ))}
              </span>
              <span className="flap-label" aria-hidden="true">
                {stat.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function About() {
  const root = useRef<HTMLElement>(null);
  const words = useMemo(() => splitWords(about.statement), []);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.fromTo(
        '[data-word]',
        { opacity: 0.13 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: '[data-statement]', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
        },
      );
      gsap.from('[data-fact]', {
        x: -24,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.07,
        scrollTrigger: { trigger: '[data-facts]', start: 'top 85%', once: true },
      });
    });
    return () => mm.revert();
  }, root);

  return (
    <section ref={root} id="about" className="section about" aria-labelledby="about-title">
      <div className="shell about-grid">
        <aside className="about-side">
          <div data-reveal>
            <SlotChip slot={about.slot} />
          </div>
          <h2 id="about-title" className="about-title" data-reveal>
            {about.title}
          </h2>
          {about.portrait?.show && (
            <figure className="about-portrait" data-reveal>
              <img
                src={portrait.src}
                srcSet={portrait.srcSet}
                sizes={portrait.srcSet ? '(max-width: 1023px) 10.5rem, 12rem' : undefined}
                alt={about.portrait.alt}
                width={portrait.width}
                height={portrait.height}
                loading="lazy"
                decoding="async"
                style={portrait.placeholder ? { backgroundImage: `url(${portrait.placeholder})` } : undefined}
              />
              <figcaption>
                <strong>{site.name}</strong>
                <span>{site.role}</span>
              </figcaption>
            </figure>
          )}
          <dl data-facts className="facts">
            {about.facts.map((fact) => (
              <div key={fact.label} data-fact className="fact">
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <div className="about-main">
          <p data-statement className="statement">
            {words.map(({ word, accent, glue }, index) => (
              <Fragment key={index}>
                {index > 0 && !glue ? ' ' : null}
                <span data-word className={accent ? 'statement-accent' : undefined}>
                  {word}
                </span>
              </Fragment>
            ))}
          </p>
          <div className="about-copy">
            {about.paragraphs.map((text) => (
              <p key={text.slice(0, 24)} data-reveal>
                {text}
              </p>
            ))}
          </div>
          <SplitFlapBoard />
        </div>
      </div>
    </section>
  );
}
