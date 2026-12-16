import { useEffect, useRef } from 'react';
import { ticker } from '../content';
import { subscribeScroll } from '../lib/scroll';

/**
 * LED ticker, like the screens outside a venue. It scrolls on its own and speeds up
 * while the page is scrolled. Pure JS (no GSAP), paused when off screen.
 */
export function Ticker() {
  const track = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = track.current;
    const box = wrap.current;
    if (!el || !box) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let x = 0;
    let boost = 0;
    let raf = 0;
    let last = performance.now();
    let visible = false;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      boost *= Math.pow(0.04, dt);
      const half = el.scrollWidth / 2;
      x -= (70 + boost) * dt;
      if (half > 0 && -x >= half) x += half;
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(box);
    const unsubscribe = subscribeScroll(({ velocity }) => {
      boost = Math.min(900, Math.max(boost, Math.abs(velocity) * 0.45));
    });
    return () => {
      io.disconnect();
      unsubscribe();
      cancelAnimationFrame(raf);
    };
  }, []);

  const row = (
    <>
      <span className="ticker-label">{ticker.label}</span>
      {ticker.items.map((item) => (
        <span key={item} className="ticker-item">
          <span className="ticker-star">✦</span>
          {item}
        </span>
      ))}
    </>
  );

  return (
    <div ref={wrap} className="ticker" aria-label={`${ticker.label}: ${ticker.items.join(', ')}`} role="img">
      <div ref={track} className="ticker-track" aria-hidden="true">
        <div className="ticker-row">{row}</div>
        <div className="ticker-row">{row}</div>
      </div>
      <span className="ticker-dots" aria-hidden="true" />
    </div>
  );
}
