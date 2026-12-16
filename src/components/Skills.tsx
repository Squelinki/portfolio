import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { skills, type Tone } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { useFinePointer } from '../lib/media';
import { SectionHead } from './SlotChip';

const STICKER_TONES: Tone[] = ['blue', 'ice', 'coral', 'paper', 'violet', 'ink'];
const STICKER_TILTS = [-7, 5, -3, 8, -9, 4, 6, -5, 3, -8, 7, -4];

/** Tools as stickers on a flight case. They can be dragged around (pointer only, purely for fun). */
function FlightCase() {
  const box = useRef<HTMLUListElement>(null);
  const finePointer = useFinePointer();
  const layer = useRef(10);

  const onPointerDown = (event: ReactPointerEvent<HTMLLIElement>) => {
    const el = event.currentTarget;
    const container = box.current;
    if (!container) return;
    el.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startY = event.clientY;
    const baseX = Number(el.dataset.x || 0);
    const baseY = Number(el.dataset.y || 0);
    const bounds = container.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    layer.current += 1;
    el.style.zIndex = String(layer.current);
    el.classList.add('is-dragging');

    const move = (e: PointerEvent) => {
      const dx = Math.min(Math.max(e.clientX - startX, bounds.left - rect.left), bounds.right - rect.right);
      const dy = Math.min(Math.max(e.clientY - startY, bounds.top - rect.top), bounds.bottom - rect.bottom);
      el.dataset.x = String(baseX + dx);
      el.dataset.y = String(baseY + dy);
      el.style.translate = `${baseX + dx}px ${baseY + dy}px`;
    };
    const up = () => {
      el.classList.remove('is-dragging');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <div className="case" data-reveal>
      <div className="case-head">
        <span>{skills.caseTitle}</span>
        <span className="case-hint">{finePointer ? skills.caseHint : skills.caseHintTouch}</span>
      </div>
      <ul ref={box} data-stickers className="case-body">
        {skills.tools.map((tool, index) => {
          const shape = tool.length <= 6 ? 'circle' : index % 3 === 0 ? 'tag' : 'pill';
          return (
            <li
              key={tool}
              data-sticker
              className={`sticker sticker-${shape} tone-${STICKER_TONES[index % STICKER_TONES.length]}`}
              style={{ ['--tilt' as string]: `${STICKER_TILTS[index % STICKER_TILTS.length]}deg` }}
              onPointerDown={onPointerDown}
            >
              {tool}
            </li>
          );
        })}
      </ul>
      <span className="case-corner tl" aria-hidden="true" />
      <span className="case-corner tr" aria-hidden="true" />
      <span className="case-corner bl" aria-hidden="true" />
      <span className="case-corner br" aria-hidden="true" />
    </div>
  );
}

/** Languages as channels on a mixing desk: the faders slide up when the desk comes into view. */
function MixingDesk() {
  const desk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = desk.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('is-on');
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-on');
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const LEDS = 12;
  return (
    <div ref={desk} className="desk" data-reveal>
      <div className="desk-head">
        <span>{skills.langTitle}</span>
        <span className="desk-note">{skills.langNote}</span>
      </div>
      <ul className="desk-channels">
        {skills.languages.map((lang, index) => {
          const level = Math.min(1, Math.max(0, lang.fader / 100));
          const lit = Math.max(1, Math.round(level * LEDS));
          return (
            <li key={lang.name} className="channel" style={{ ['--level' as string]: level, ['--delay' as string]: `${index * 0.12}s` }}>
              <span className="sr-only">
                {lang.name}: {lang.level}
                {lang.detail ? ` (${lang.detail})` : ''}
              </span>
              <span className="channel-meter" aria-hidden="true">
                {Array.from({ length: LEDS }, (_, i) => (
                  <span key={i} className={`led ${i < lit ? 'is-lit' : ''} ${i >= LEDS - 2 ? 'is-peak' : i >= LEDS - 5 ? 'is-hot' : ''}`} style={{ ['--i' as string]: i }} />
                ))}
              </span>
              <span className="channel-fader" aria-hidden="true">
                <span className="fader-knob" />
              </span>
              <span className="channel-level" aria-hidden="true">
                {lang.level}
              </span>
              <span className="channel-name" aria-hidden="true">
                {lang.name}
              </span>
            </li>
          );
        })}
      </ul>
      {skills.languages
        .filter((lang) => lang.detail)
        .map((lang) => (
          <p key={lang.name} className="desk-detail" aria-hidden="true">
            {lang.name} · {lang.detail}
          </p>
        ))}
    </div>
  );
}

export function Skills() {
  const root = useRef<HTMLElement>(null);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.from('[data-sticker]', {
        y: -70,
        autoAlpha: 0,
        rotation: (i: number) => (i % 2 ? 24 : -24),
        duration: 0.9,
        ease: 'back.out(2.2)',
        stagger: 0.05,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: { trigger: '[data-stickers]', start: 'top 80%', once: true },
      });
      gsap.from('[data-setlist-item]', {
        x: -18,
        autoAlpha: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.06,
        scrollTrigger: { trigger: '[data-setlist]', start: 'top 82%', once: true },
      });
      gsap.from('[data-band]', {
        xPercent: (i: number) => (i % 2 ? 40 : -40),
        autoAlpha: 0,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.08,
        scrollTrigger: { trigger: '[data-bands]', start: 'top 85%', once: true },
      });
    });
    return () => mm.revert();
  }, root);

  return (
    <section ref={root} id="skills" className="section skills" aria-labelledby="skills-title">
      <div className="shell">
        <SectionHead slot={skills.slot} id="skills-title">
          {skills.title}
        </SectionHead>

        <div className="skills-grid">
          <div data-setlist className="setlist" data-reveal>
            <span className="setlist-tape" aria-hidden="true" />
            <h3 className="setlist-title">{skills.setlistTitle}</h3>
            <ol className="setlist-items">
              {skills.setlist.map((item, index) => (
                <li key={item} data-setlist-item>
                  <span className="setlist-no">{String(index + 1).padStart(2, '0')}</span>
                  {item}
                </li>
              ))}
            </ol>
          </div>

          <FlightCase />

          <div className="bands-block">
            <div className="block-head" data-reveal>
              <h3>{skills.certsTitle}</h3>
              <span>{skills.certsNote}</span>
            </div>
            <ul data-bands className="bands">
              {skills.certs.map((cert, index) => (
                <li key={cert.name} data-band className={`band tone-${cert.tone}`} style={{ ['--tilt' as string]: `${index % 2 ? 0.8 : -0.8}deg` }}>
                  <span className="band-snap" aria-hidden="true" />
                  <span className="band-name">{cert.name}</span>
                  <span className="band-detail">{cert.detail}</span>
                </li>
              ))}
            </ul>
          </div>

          <MixingDesk />
        </div>
      </div>
    </section>
  );
}
