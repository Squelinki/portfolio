import { Fragment, useEffect, useRef, useState } from 'react';
import { contact, site } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { useScrollProgress, useTilt } from '../lib/motion';
import { withAccent } from '../lib/text';
import { MagneticButton } from './MagneticButton';
import { SlotChip } from './SlotChip';

export function Contact() {
  const root = useRef<HTMLElement>(null);
  const printer = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  // Final curtain: it opens (--curtain from 0 to 1) as the section comes up the screen.
  useScrollProgress(root, { start: 0.96, end: 0.3, variable: '--curtain' });
  useTilt(printer, 9);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.from('[data-contact-line] > span', {
        yPercent: 110,
        duration: 1.2,
        ease: 'expo.out',
        stagger: 0.1,
        scrollTrigger: { trigger: '[data-contact-title]', start: 'top 85%', once: true },
      });
    });
    return () => mm.revert();
  }, root);

  // The ticket "prints" out of its slot when the printer comes into view.
  useEffect(() => {
    const el = printer.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('is-printed');
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-printed');
          io.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${site.email}`;
    }
  };

  return (
    <section ref={root} id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="curtain" aria-hidden="true">
        <span className="curtain-half curtain-left" />
        <span className="curtain-half curtain-right" />
      </div>
      <div className="shell contact-grid">
        <div className="contact-copy">
          <div data-reveal>
            <SlotChip slot={contact.slot} />
          </div>
          <h2 id="contact-title" data-contact-title className="contact-title">
            {contact.lines.map((line, index) => (
              <Fragment key={line}>
                {index > 0 && ' '}
                <span data-contact-line className="line-mask">
                  <span>{withAccent(line, 'contact-accent')}</span>
                </span>
              </Fragment>
            ))}
          </h2>
          <p className="contact-text" data-reveal>
            {contact.text}
          </p>
          <div className="contact-actions" data-reveal>
            <MagneticButton href={`mailto:${site.email}`}>{contact.email}</MagneticButton>
            <button type="button" className="btn btn-ghost" onClick={copy} aria-live="polite">
              <span className="btn-inner">
                <span className="btn-plain">{copied ? `${contact.copied} ✓` : contact.copy}</span>
              </span>
            </button>
            <MagneticButton href={site.linkedin} variant="ghost" target="_blank" rel="noopener noreferrer">
              {contact.linkedin}
            </MagneticButton>
          </div>
          <p className="contact-email" data-reveal>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </div>

        <div ref={printer} className="printer" aria-hidden="true">
          <span className="printer-slot" />
          <div className="printer-paper">
            <div className="coffee-ticket">
              <p className="coffee-admit">{contact.ticket.admit}</p>
              <p className="coffee-title">{contact.ticket.title}</p>
              <p className="coffee-line">{contact.ticket.where}</p>
              <p className="coffee-line">{contact.ticket.dress}</p>
              <div className="coffee-foot">
                <span>{contact.ticket.number}</span>
                <svg className="coffee-cup" viewBox="0 0 32 32">
                  <path d="M6 12h16v7a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                  <path d="M22 14h2.5a3.5 3.5 0 0 1 0 7H22" fill="none" stroke="currentColor" strokeWidth="2.2" />
                  <path d="M11 4c-1.5 2 1.5 3 0 5M16 4c-1.5 2 1.5 3 0 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
