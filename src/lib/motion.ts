import { useEffect, type RefObject } from 'react';
import { subscribeScroll } from './scroll';

/**
 * Small motion helpers that work without GSAP (plain IntersectionObserver, scroll and pointer
 * events). They drive CSS variables and classes; the look itself lives in index.css.
 */

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Adds `className` to the element the first time it enters the viewport (at once with reduced motion). */
export function useInViewClass(
  ref: RefObject<HTMLElement | null>,
  { className = 'is-in', threshold = 0.25, rootMargin = '0px 0px -8% 0px' } = {},
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      el.classList.add(className);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add(className);
          io.disconnect();
        }
      },
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, className, threshold, rootMargin]);
}

interface ProgressOptions {
  /** Progress is 0 while the element's top is below this point (fraction of the viewport height). */
  start?: number;
  /** Progress reaches 1 when the element's top reaches this point (fraction of the viewport height). */
  end?: number;
  /** Name of the CSS variable written on the element. */
  variable?: string;
  /** Called with the progress (0 to 1) on every change. */
  onProgress?: (progress: number) => void;
}

/**
 * Scroll-linked progress: writes a 0–1 CSS variable (default --p) on the element while it moves
 * through the viewport. If the page ends before the element reaches `end`, the progress still
 * reaches 1 at the very bottom of the page. With reduced motion, the variable stays at 1.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, options: ProgressOptions = {}) {
  const { start = 1, end = 0.35, variable = '--p', onProgress } = options;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.setProperty(variable, '1');
      onProgress?.(1);
      return;
    }

    let last = -1;
    const update = () => {
      const vh = window.innerHeight;
      const rect = el.getBoundingClientRect();
      const maxScroll = document.documentElement.scrollHeight - vh;
      // Where the element's top will be at the bottom of the page.
      const topAtEnd = rect.top + window.scrollY - maxScroll;
      const startPx = start * vh;
      const endPx = Math.min(startPx - 1, Math.max(end * vh, topAtEnd + 2));
      const raw = (startPx - rect.top) / (startPx - endPx);
      const progress = Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000;
      if (progress !== last) {
        last = progress;
        el.style.setProperty(variable, String(progress));
        onProgress?.(progress);
      }
    };

    const unsubscribe = subscribeScroll(update);
    window.addEventListener('resize', update);
    return () => {
      unsubscribe();
      window.removeEventListener('resize', update);
    };
  }, [ref, start, end, variable, onProgress]);
}

/**
 * 3D tilt that follows the mouse (fine pointers only): writes --rx and --ry (degrees) and the
 * glare position --gx and --gy (%) on the element.
 */
export function useTilt(ref: RefObject<HTMLElement | null>, max = 8) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let raf = 0;
    let pending: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      if (!pending) return;
      const rect = el.getBoundingClientRect();
      const x = (pending.clientX - rect.left) / rect.width;
      const y = (pending.clientY - rect.top) / rect.height;
      el.style.setProperty('--ry', `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pending = event;
      el.classList.add('is-tilting');
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      pending = null;
      cancelAnimationFrame(raf);
      raf = 0;
      el.classList.remove('is-tilting');
      ['--rx', '--ry', '--gx', '--gy'].forEach((name) => el.style.removeProperty(name));
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      onLeave();
    };
  }, [ref, max]);
}
