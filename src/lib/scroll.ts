/** Shared scroll tracking: position, velocity (px/s) and direction, computed once per frame. */

export interface ScrollState {
  y: number;
  velocity: number;
  direction: 1 | -1;
}

type Listener = (state: ScrollState) => void;

const listeners = new Set<Listener>();
let lastY = 0;
let lastT = 0;
let velocity = 0;
let direction: 1 | -1 = 1;
let queued = false;

function frame(now: number) {
  queued = false;
  const y = window.scrollY;
  const dt = Math.max(8, now - lastT);
  const instant = ((y - lastY) / dt) * 1000;
  velocity = velocity * 0.6 + instant * 0.4;
  if (y !== lastY) direction = y > lastY ? 1 : -1;
  lastY = y;
  lastT = now;
  const state = { y, velocity, direction };
  listeners.forEach((listener) => listener(state));
}

function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

export function subscribeScroll(listener: Listener): () => void {
  if (listeners.size === 0) {
    lastY = window.scrollY;
    lastT = performance.now();
    velocity = 0;
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  listeners.add(listener);
  listener({ y: window.scrollY, velocity: 0, direction });
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('scroll', onScroll);
  };
}
