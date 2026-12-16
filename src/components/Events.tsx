import { useEffect, useRef, useState } from 'react';
import { events, type EventTicket } from '../content';
import { DESKTOP, MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { MagneticButton } from './MagneticButton';
import { SlotChip } from './SlotChip';

function Barcode({ seed }: { seed: string }) {
  // Decorative barcode, identical on every load.
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < 34; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    bars.push(1 + ((h >>> 16) % 3));
  }
  return (
    <span className="barcode" aria-hidden="true">
      {bars.map((w, i) => (
        <span key={i} style={{ flexGrow: w }} />
      ))}
    </span>
  );
}

function Ticket({ ticket, index }: { ticket: EventTicket; index: number }) {
  const number = String(index + 1).padStart(2, '0');
  return (
    <article className={`ticket tone-${ticket.tone}`} data-ticket aria-labelledby={`ticket-${index}`}>
      <div className="ticket-main">
        <p className="ticket-top">
          <span>{ticket.org}</span>
          <span>{ticket.date}</span>
        </p>
        <p className="ticket-track">{ticket.track}</p>
        <h3 id={`ticket-${index}`} className="ticket-name">
          {ticket.name}
        </h3>
        <p className="ticket-venue">{ticket.venue}</p>
        <p className="ticket-summary">{ticket.summary}</p>
        <ul className="ticket-points">
          {ticket.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <div className="ticket-perf" aria-hidden="true" />
      <div className="ticket-stub">
        <span className="stub-admit">{events.admit}</span>
        <span className="stub-number">Nº {number}</span>
        <span className="ticket-stamp" aria-hidden="true">
          {ticket.stamp}
        </span>
        <span className="stub-role">
          <small>{events.roleLabel}</small>
          {ticket.role}
        </span>
        <Barcode seed={ticket.name} />
      </div>
    </article>
  );
}

/**
 * Selected work as tickets (events, campaigns, websites...). On large screens with GSAP, the section pins and the
 * tickets slide sideways as you scroll; each one gets stamped as it reaches the middle.
 * On phones (or without GSAP), it is a native swipeable row; on large screens without GSAP, a grid.
 */
export function Events() {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState(1);

  // Stamps and counter: an IntersectionObserver works for the pinned, swipe and grid layouts alike.
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const tickets = Array.from(t.querySelectorAll<HTMLElement>('[data-ticket]'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      tickets.forEach((el) => el.classList.add('is-stamped'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-stamped');
            setCurrent(tickets.indexOf(entry.target as HTMLElement) + 1);
          }
        });
      },
      { rootMargin: '0px -30% 0px 0px', threshold: 0.6 },
    );
    tickets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Progress bar of the native swipe row (phones, tablets).
  useEffect(() => {
    const v = viewport.current;
    if (!v) return;
    const onScroll = () => {
      const max = v.scrollWidth - v.clientWidth;
      if (bar.current && max > 0) bar.current.style.transform = `scaleX(${Math.min(1, v.scrollLeft / max)})`;
    };
    v.addEventListener('scroll', onScroll, { passive: true });
    return () => v.removeEventListener('scroll', onScroll);
  }, []);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();

    mm.add(`${DESKTOP} and ${MOTION_OK}`, () => {
      const s = section.current;
      const p = pin.current;
      const t = track.current;
      const v = viewport.current;
      if (!s || !p || !t || !v) return;
      s.classList.add('is-scroll-driven');

      const distance = () => Math.max(0, t.scrollWidth - v.clientWidth);
      gsap.to(t, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: p,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: p,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });

      return () => {
        s.classList.remove('is-scroll-driven');
        if (bar.current) bar.current.style.transform = '';
      };
    });

    mm.add(MOTION_OK, () => {
      gsap.from('[data-events-head] > *', {
        y: 32,
        autoAlpha: 0,
        duration: 1.05,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: section.current, start: 'top 82%', once: true },
      });
    });

    return () => mm.revert();
  }, section);

  const total = events.items.length;

  return (
    <section ref={section} id="work" aria-labelledby="events-title" className="events">
      <div ref={pin} className="events-pin">
        <div data-events-head className="shell events-head">
          <div>
            <SlotChip slot={events.slot} />
            <h2 id="events-title" className="section-title">
              {events.title}
            </h2>
          </div>
          <div className="events-meta">
            <span className="events-count" aria-hidden="true">
              {String(Math.min(current, total)).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            <span className="events-hint events-hint-desktop">{events.hintDesktop}</span>
            <span className="events-hint events-hint-touch">{events.hintTouch}</span>
            <span className="events-progress" aria-hidden="true">
              <span ref={bar} />
            </span>
          </div>
        </div>

        <div ref={viewport} className="events-viewport" tabIndex={0} aria-label={events.viewportLabel}>
          <ul ref={track} className="events-track">
            {events.items.map((ticket, index) => (
              <li key={ticket.name} className="events-item">
                <Ticket ticket={ticket} index={index} />
              </li>
            ))}
            <li className="events-item events-item-outro">
              <div className="events-outro">
                <p className="events-outro-kicker">{events.outroKicker}</p>
                <p className="events-outro-title">{events.outroTitle}</p>
                <MagneticButton href="#photos">{events.outroCta}</MagneticButton>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
