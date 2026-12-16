import type { GsapStatic, ScrollTriggerStatic } from '../types/gsap';

/**
 * GSAP is loaded by two <script defer> tags placed before the app (index.html), so it is
 * already available here. If it could not load (offline, CDN blocked), these values stay
 * `undefined` and the site simply shows without GSAP animations.
 */
const w = typeof window === 'undefined' ? undefined : window;

export const gsap: GsapStatic | undefined = w?.gsap;
export const ScrollTrigger: ScrollTriggerStatic | undefined = w?.ScrollTrigger;
export const motionReady = Boolean(gsap && ScrollTrigger);

if (gsap && ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export const MOTION_OK = '(prefers-reduced-motion: no-preference)';
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
export const DESKTOP = '(min-width: 1024px)';
