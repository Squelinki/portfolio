import { useEffect, useRef, useState } from 'react';
import { nav, site } from '../content';
import { subscribeScroll } from '../lib/scroll';
import { LocalTime } from './LocalTime';
import { MagneticButton } from './MagneticButton';

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  // Over the navy hero, the bar uses light text; past it, the usual dark text on paper.
  const [overHero, setOverHero] = useState(true);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  // Solid background after a few pixels; the bar hides when scrolling down and comes back when scrolling up.
  useEffect(
    () =>
      subscribeScroll(({ y, direction }) => {
        setScrolled(y > 24);
        setHidden(y > 160 && direction === 1);
        const hero = document.getElementById('top');
        setOverHero(hero ? y < hero.offsetHeight - 56 : false);
      }),
    [],
  );

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    firstLinkRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 900) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      root.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <>
      <header
        className="nav"
        data-scrolled={scrolled}
        data-hidden={hidden && !open}
        data-open={open}
        data-tone={overHero && !open ? 'dark' : 'light'}
      >
        <nav aria-label="Main" className="shell nav-inner">
          <a href="#top" className="nav-logo" aria-label={`${site.name}, back to the top`}>
            <span className="logo-mark" aria-hidden="true">
              {site.initials}
            </span>
            <span className="nav-logo-name">{site.name}</span>
          </a>

          {/* Contact is already the button on the right, so the list skips it on large screens. */}
          <ul className="nav-links">
            {nav
              .filter((item) => item.href !== '#contact')
              .map((item) => (
                <li key={item.href}>
                  <a href={item.href}>
                    <span className="nav-time">{item.time}</span>
                    {item.label}
                  </a>
                </li>
              ))}
          </ul>

          <div className="nav-right">
            <span className="nav-live">
              <span className="live-dot" aria-hidden="true" />
              Live from {site.city} <LocalTime />
            </span>
            <MagneticButton href="#contact" className="btn-sm nav-cta" icon={false}>
              Get in touch
            </MagneticButton>
            <button
              ref={toggleRef}
              type="button"
              className="menu-toggle"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((value) => !value)}
            >
              <span className="sr-only">{open ? 'Close the menu' : 'Open the menu'}</span>
              <span className="menu-toggle-bars" aria-hidden="true" />
            </button>
          </div>
        </nav>
      </header>

      {/* Outside the header: its backdrop filter would break the fixed positioning of the panel. */}
      <div id="mobile-menu" className="menu-panel" data-open={open} hidden={!open}>
        <p className="shell menu-kicker">Today’s programme</p>
        <ul className="shell menu-list">
          {nav.map((item, index) => (
            <li key={item.href} style={{ transitionDelay: open ? `${80 + index * 55}ms` : '0ms' }}>
              <a ref={index === 0 ? firstLinkRef : undefined} href={item.href} onClick={() => setOpen(false)}>
                <span className="menu-time">{item.time}</span>
                <span className="menu-label">{item.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="shell menu-foot">
          <span className="live-dot" aria-hidden="true" />
          Live from {site.city} · <LocalTime />
        </p>
      </div>
    </>
  );
}
