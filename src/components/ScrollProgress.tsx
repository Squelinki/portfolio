import { useEffect, useRef } from 'react';
import { subscribeScroll } from '../lib/scroll';

/** Thin progress bar at the top of the window (works without GSAP). */
export function ScrollProgress() {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      subscribeScroll(({ y }) => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }),
    [],
  );
  return (
    <div className="scroll-progress" aria-hidden="true">
      <span ref={bar} />
    </div>
  );
}
