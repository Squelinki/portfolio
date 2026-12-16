import { useLayoutEffect, type DependencyList, type RefObject } from 'react';
import { gsap, ScrollTrigger } from './gsap';
import type { GsapStatic, ScrollTriggerStatic } from '../types/gsap';

type Setup = (g: GsapStatic, st: ScrollTriggerStatic) => void | (() => void);

/**
 * Lightweight useGSAP: creates the animations in a gsap.context scoped to the component,
 * before paint (no flash), and reverts them cleanly on unmount. Does nothing without GSAP.
 */
export function useGsap(setup: Setup, scope: RefObject<HTMLElement | null>, deps: DependencyList = []) {
  useLayoutEffect(() => {
    const g = gsap;
    const st = ScrollTrigger;
    if (!g || !st) return;
    let teardown: void | (() => void);
    const ctx = g.context(() => {
      teardown = setup(g, st);
    }, scope.current ?? undefined);
    return () => {
      if (typeof teardown === 'function') teardown();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
