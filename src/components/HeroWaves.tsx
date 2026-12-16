import { useEffect, useRef } from 'react';
import { createWaves, type WaveOptions } from '../lib/waves';

/** Quality levels, from the richest to the lightest: the animation steps down on slow devices. */
const LARGE: WaveOptions[] = [
  { start: 0.2, strands: 14, particles: 110, step: 7 },
  { start: 0.2, strands: 9, particles: 60, step: 10 },
];
const SMALL: WaveOptions[] = [
  { start: 0, strands: 9, particles: 50, step: 9 },
  { start: 0, strands: 6, particles: 30, step: 12 },
];

/**
 * Animated background of the hero, after the banner of my CV: ribbons of light on navy.
 * - starts moving once the 3D badge has landed (event "badge:settled", or after 4 s);
 * - about 30 frames per second, only while the hero is on screen and the tab is visible;
 * - watches the frame rate of the page and steps down (then stops on the current frame) if the
 *   device struggles;
 * - a still frame with reduced motion.
 */
export function HeroWaves() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let small = false;
    let level = 0;
    let waves = createWaves(LARGE[0]);
    let raf = 0;
    let running = false;
    let allowed = false;
    let frozen = false;
    let onScreen = true;
    let time = 6;
    let last = 0;
    let previous = 0;
    let interval = 16.7;
    let frames = 0;

    const build = () => {
      waves = createWaves((small ? SMALL : LARGE)[level]);
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      waves.draw(ctx, width, height, time);
    };

    const resize = () => {
      small = el.clientWidth < 700;
      // The ribbons are soft: a modest resolution keeps them light to draw.
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      build();
      draw();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // Frame rate of the whole page: below about 22 fps, a lighter level, then a still frame.
      if (previous) interval = interval * 0.85 + (now - previous) * 0.15;
      previous = now;
      frames += 1;
      if (frames > 20 && interval > 45) {
        frames = 0;
        interval = 16.7;
        if (level < LARGE.length - 1) {
          level += 1;
          build();
        } else {
          frozen = true;
          stop();
          return;
        }
      }
      if (now - last < 31) return;
      // Elapsed time is capped, so coming back to the tab does not make the waves jump.
      time += Math.min(0.06, (now - last) / 1000);
      last = now;
      draw();
    };
    const play = () => {
      if (running || frozen || reduced || !allowed || !onScreen || document.hidden) return;
      running = true;
      last = performance.now();
      previous = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const allow = () => {
      allowed = true;
      play();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) play();
      else stop();
    });
    io.observe(el);
    const onVisibility = () => (document.hidden ? stop() : play());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('badge:settled', allow);
    const fallback = window.setTimeout(allow, 4000);

    resize();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('badge:settled', allow);
      window.clearTimeout(fallback);
    };
  }, []);

  return <canvas ref={canvas} className="hero-waves" aria-hidden="true" />;
}
