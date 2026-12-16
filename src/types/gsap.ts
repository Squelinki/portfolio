/**
 * Minimal types for GSAP loaded from the CDN (window.gsap / window.ScrollTrigger).
 * Only the part of the API used by the site is described here.
 */

export type GsapTarget = string | Element | null | undefined | ArrayLike<Element | null> | object;

export interface ScrollTriggerSelf {
  progress: number;
  direction: number;
  isActive: boolean;
  start: number;
  end: number;
  getVelocity(): number;
  kill(revert?: boolean): void;
  refresh(): void;
}

export interface ScrollTriggerVars {
  trigger?: Element | string | null;
  start?: string | number | (() => string | number);
  end?: string | number | (() => string | number);
  scrub?: boolean | number;
  pin?: boolean | Element | string | null;
  pinSpacing?: boolean | 'margin' | 'padding';
  anticipatePin?: number;
  invalidateOnRefresh?: boolean;
  once?: boolean;
  toggleActions?: string;
  containerAnimation?: GsapAnimation;
  onUpdate?: (self: ScrollTriggerSelf) => void;
  onEnter?: (self: ScrollTriggerSelf) => void;
  onLeave?: (self: ScrollTriggerSelf) => void;
  onEnterBack?: (self: ScrollTriggerSelf) => void;
  onLeaveBack?: (self: ScrollTriggerSelf) => void;
  onRefresh?: (self: ScrollTriggerSelf) => void;
}

export interface GsapVars {
  [property: string]: unknown;
  duration?: number;
  delay?: number;
  ease?: string;
  stagger?: number | { each?: number; amount?: number; from?: string | number };
  repeat?: number;
  yoyo?: boolean;
  immediateRender?: boolean;
  overwrite?: boolean | 'auto';
  clearProps?: string;
  scrollTrigger?: ScrollTriggerVars;
  onComplete?: () => void;
  onUpdate?: () => void;
}

export interface GsapTimelineVars extends GsapVars {
  defaults?: GsapVars;
  paused?: boolean;
}

export interface GsapAnimation {
  play(): this;
  pause(): this;
  reverse(): this;
  restart(): this;
  kill(): this;
  progress(): number;
  progress(value: number): this;
  timeScale(): number;
  timeScale(value: number): this;
  scrollTrigger?: ScrollTriggerSelf;
}

export interface GsapTimeline extends GsapAnimation {
  to(targets: GsapTarget, vars: GsapVars, position?: string | number): this;
  from(targets: GsapTarget, vars: GsapVars, position?: string | number): this;
  fromTo(targets: GsapTarget, fromVars: GsapVars, toVars: GsapVars, position?: string | number): this;
  set(targets: GsapTarget, vars: GsapVars, position?: string | number): this;
}

export interface GsapContext {
  revert(): void;
  kill(revert?: boolean): void;
  add(fn: () => void): void;
}

export interface GsapMatchMediaContext {
  conditions?: Record<string, boolean>;
}

export interface GsapMatchMedia {
  add(
    query: string | Record<string, string>,
    setup: (context: GsapMatchMediaContext) => void | (() => void),
    scope?: Element | null,
  ): GsapMatchMedia;
  revert(): void;
}

export interface GsapStatic {
  to(targets: GsapTarget, vars: GsapVars): GsapAnimation;
  from(targets: GsapTarget, vars: GsapVars): GsapAnimation;
  fromTo(targets: GsapTarget, fromVars: GsapVars, toVars: GsapVars): GsapAnimation;
  set(targets: GsapTarget, vars: GsapVars): GsapAnimation;
  timeline(vars?: GsapTimelineVars): GsapTimeline;
  context(setup: () => void, scope?: Element | null): GsapContext;
  matchMedia(): GsapMatchMedia;
  quickTo(target: GsapTarget, property: string, vars?: GsapVars): (value: number) => void;
  killTweensOf(targets: GsapTarget): void;
  registerPlugin(...plugins: unknown[]): void;
  utils: {
    toArray<T extends Element = HTMLElement>(targets: GsapTarget, scope?: Element | null): T[];
  };
}

export interface ScrollTriggerStatic {
  create(vars: ScrollTriggerVars): ScrollTriggerSelf;
  refresh(safe?: boolean): void;
  config(vars: { ignoreMobileResize?: boolean; limitCallbacks?: boolean }): void;
}

declare global {
  interface Window {
    gsap?: GsapStatic;
    ScrollTrigger?: ScrollTriggerStatic;
  }
}
