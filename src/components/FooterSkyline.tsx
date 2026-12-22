import { useEffect, useRef } from 'react';
import { createSkyline, type Box, type SkylineLayout } from '../lib/skyline';

/** Minutes past the hour in Paris: the real tower sparkles for five minutes every hour, at night. */
function parisMinute() {
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', minute: 'numeric' }).format(new Date()));
  } catch {
    return new Date().getMinutes();
  }
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Paris by night behind the footer, after the third banner of my LinkedIn profile (see
 * lib/skyline.ts). The tower builds itself when the footer comes into view, then turns slowly.
 * It leans towards the mouse and its beacon aims a beam at it; on touch screens, a finger on the
 * footer does the same for a few seconds. It sparkles when the mouse goes over it (or a tap on it).
 * - about 30 frames per second, only while the footer is on screen and the tab is visible;
 * - a still frame on slow devices and with reduced motion.
 */
export function FooterSkyline() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    const footer = el?.closest('footer');
    if (!el || !ctx || !footer) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const skyline = createSkyline();

    const layout: SkylineLayout = { width: 0, height: 0, baseY: 0, towerX: 0, towerH: 0 };
    let dpr = 1;
    let box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
    let raf = 0;
    let running = false;
    let frozen = false;
    let onScreen = false;
    let started = reduced;
    let progress = reduced ? 1 : 0;
    let beacon = reduced ? 1 : 0;
    let time = 0;
    let last = 0;
    let previous = 0;
    let interval = 16.7;
    let frames = 0;
    let yaw = 0.62;
    let offsetYaw = 0;
    let offsetPitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let hover = false;
    // The pointer, smoothed: where the beam aims and how far the tower leans.
    let pointerX = 0;
    let pointerY = 0;
    let aimX = 0;
    let aimY = 0;
    let aim = 0;
    let lean = 0;
    let targetLean = 0;
    let pointerActive = false;
    let touchUntil = 0;
    let tapUntil = 0;
    let hourly = parisMinute() < 5;

    const draw = (dt: number) => {
      if (!layout.width || !layout.height) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      box = skyline.draw(ctx, layout, {
        time,
        dt,
        yaw: yaw + offsetYaw,
        pitch: 0.1 + offsetPitch,
        reveal: easeOut(progress),
        beacon,
        sparkle: !reduced && !frozen && (hover || hourly || performance.now() < tapUntil),
        lean,
        aimX,
        aimY,
        aim,
      });
    };

    const resize = () => {
      const rect = el.getBoundingClientRect();
      const line = footer.querySelector('.footer-bottom');
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      layout.width = el.clientWidth;
      layout.height = el.clientHeight;
      layout.baseY = Math.max(60, line ? line.getBoundingClientRect().top - rect.top : layout.height - 60);
      const wide = layout.width >= 900;
      layout.towerH = wide ? Math.min(layout.baseY - 40, 470, layout.width * 0.34) : Math.min(layout.baseY * 0.6, 300, layout.width * 0.72);
      layout.towerX = layout.width * (wide ? 0.83 : 0.8);
      el.width = Math.max(1, Math.round(layout.width * dpr));
      el.height = Math.max(1, Math.round(layout.height * dpr));
      draw(0);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (previous) interval = interval * 0.85 + (now - previous) * 0.15;
      previous = now;
      frames += 1;
      // Judged over about three seconds, so a single busy moment (scrolling, a video starting) does not count.
      if (frames > 90 && interval > 60) {
        // The device struggles: finish the tower and keep a still frame.
        frozen = true;
        progress = 1;
        beacon = 1;
        stop();
        draw(0);
        return;
      }
      if (now - last < 31) return;
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      time += dt;
      if (started && progress < 1) progress = Math.min(1, progress + dt / 2.6);
      if (progress >= 1 && beacon < 1) beacon = Math.min(1, beacon + dt / 1.2);
      yaw += dt * 0.1;
      const ease = Math.min(1, dt * 3);
      offsetYaw += (targetYaw - offsetYaw) * ease;
      offsetPitch += (targetPitch - offsetPitch) * ease;
      if (touchUntil && now > touchUntil) {
        touchUntil = 0;
        release();
      }
      const follow = Math.min(1, dt * 6);
      aimX += (pointerX - aimX) * follow;
      aimY += (pointerY - aimY) * follow;
      aim += ((pointerActive && progress >= 1 ? 1 : 0) - aim) * Math.min(1, dt * 4);
      lean += (targetLean - lean) * Math.min(1, dt * 4);
      draw(dt);
    };

    const play = () => {
      if (running || frozen || reduced || !onScreen || document.hidden) return;
      running = true;
      last = performance.now();
      previous = 0;
      frames = 0;
      interval = 16.7;
      raf = requestAnimationFrame(loop);
    };

    const inside = (x: number, y: number) => x >= box.left - 18 && x <= box.right + 18 && y >= box.top - 18 && y <= box.bottom + 6;

    const release = () => {
      pointerActive = false;
      targetYaw = 0;
      targetPitch = 0;
      targetLean = 0;
    };
    // Follows a pointer at (x, y), in CSS pixels of the canvas.
    const aimAt = (x: number, y: number) => {
      if (!pointerActive) {
        // The beam starts from where the pointer is, not from the last place it was.
        aimX = x;
        aimY = y;
      }
      pointerActive = true;
      pointerX = x;
      pointerY = y;
      targetYaw = (x / Math.max(1, layout.width) - 0.5) * 0.9;
      targetPitch = (y / Math.max(1, layout.height) - 0.5) * 0.2;
      // About 9 degrees at most, towards the side of the pointer, stronger when it is close.
      const reach = Math.max(1, layout.width * 0.6);
      targetLean = Math.max(-1, Math.min(1, (x - layout.towerX) / reach)) * 0.16;
    };
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (event.pointerType === 'mouse') {
        hover = inside(x, y);
        aimAt(x, y);
      } else if (touchUntil) {
        // A finger moving on the footer (until the browser takes the gesture to scroll).
        aimAt(x, y);
        touchUntil = performance.now() + 3000;
      }
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      hover = false;
      release();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (inside(x, y)) tapUntil = performance.now() + 4000;
      // On touch screens, the tower follows the finger for three seconds after it lifts.
      aimAt(x, y);
      touchUntil = performance.now() + 3000;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (entry.intersectionRatio >= 0.25) started = true;
        if (onScreen) play();
        else stop();
      },
      { threshold: [0, 0.25] },
    );
    io.observe(el);
    const onVisibility = () => (document.hidden ? stop() : play());
    document.addEventListener('visibilitychange', onVisibility);
    footer.addEventListener('pointermove', onMove, { passive: true });
    footer.addEventListener('pointerleave', onLeave);
    footer.addEventListener('pointerdown', onDown, { passive: true });
    const clock = window.setInterval(() => {
      hourly = parisMinute() < 5;
    }, 15000);
    // Webfonts can move the horizon line after the first layout.
    document.fonts?.ready.then(resize).catch(() => undefined);

    resize();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      footer.removeEventListener('pointermove', onMove);
      footer.removeEventListener('pointerleave', onLeave);
      footer.removeEventListener('pointerdown', onDown);
      window.clearInterval(clock);
    };
  }, []);

  return <canvas ref={canvas} className="footer-skyline" aria-hidden="true" />;
}
