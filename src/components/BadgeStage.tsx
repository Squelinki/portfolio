import { useEffect, useRef, useState } from 'react';
import { media, mediaSize } from 'virtual:media';
import { badge, hero, site } from '../content';
import { useFinePointer, useReducedMotion } from '../lib/media';
import type { BadgeController } from '../three/BadgeScene';

const portrait = media(site.portrait);
const portraitSize = mediaSize(site.portrait) ?? { width: 720, height: 900 };

type Status = 'loading' | 'ready' | 'fallback';

/**
 * The hero's interactive badge. Loads the 3D scene when WebGL is available and the
 * visitor accepts motion; otherwise shows the same badge as a still image in HTML/CSS.
 */
export function BadgeStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<BadgeController | null>(null);
  const reduced = useReducedMotion();
  const finePointer = useFinePointer();
  const [status, setStatus] = useState<Status>('loading');
  const [touched, setTouched] = useState(false);
  const [showingBack, setShowingBack] = useState(false);

  // Tells the hero background it can start moving once the badge has landed (or fallen back to
  // the still version): the two animations never compete while the 3D scene loads.
  useEffect(() => {
    if (status === 'loading') return;
    const id = window.setTimeout(() => window.dispatchEvent(new Event('badge:settled')), status === 'ready' ? 1300 : 0);
    return () => window.clearTimeout(id);
  }, [status]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (reduced) {
      setStatus('fallback');
      return;
    }
    let cancelled = false;
    setStatus('loading');
    // Three.js and the scene load in their own file, after the page is on screen.
    import('../three/BadgeScene')
      .then(({ createBadgeScene }) =>
        createBadgeScene(el, {
          onInteract: () => setTouched(true),
          onFlip: (back) => setShowingBack(back),
          onLost: () => setStatus('fallback'),
        }),
      )
      .then((scene) => {
        if (cancelled) {
          scene.dispose();
          return;
        }
        controller.current = scene;
        setStatus('ready');
      })
      .catch((error) => {
        console.warn('3D badge unavailable, showing the still version.', error);
        if (!cancelled) setStatus('fallback');
      });
    return () => {
      cancelled = true;
      controller.current?.dispose();
      controller.current = null;
    };
  }, [reduced]);

  return (
    <div className="badge-stage" data-status={status}>
      <canvas ref={canvas} className="badge-canvas" aria-hidden="true" />
      <p className="sr-only">{hero.badgeLabel}</p>

      {status === 'fallback' && <BadgeStill />}

      {status === 'ready' && (
        <div className={`badge-hint ${touched ? 'is-done' : ''}`} aria-hidden="true">
          <svg viewBox="0 0 120 70" className="badge-hint-arrow">
            <path d="M6 58 C 34 60, 72 50, 104 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M90 14 L105 12 L103 27" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{finePointer ? hero.hint : hero.hintTouch}</span>
          <small>{finePointer ? hero.flipHint : hero.flipHintTouch}</small>
        </div>
      )}

      {status === 'ready' && (
        <button type="button" className="badge-flip" onClick={() => controller.current?.flip()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M15.5 7.5A6 6 0 0 0 4.6 6M4.5 12.5A6 6 0 0 0 15.4 14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M4 2.8V6.4h3.6M16 17.2v-3.6h-3.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{showingBack ? 'Show the front' : 'Flip my badge'}</span>
        </button>
      )}
    </div>
  );
}

/** Still version of the badge (no WebGL, or reduced motion). */
export function BadgeStill() {
  return (
    <div className="badge-still" aria-hidden="true">
      <span className="badge-still-strap" />
      <span className="badge-still-clip" />
      <div className="badge-still-card">
        <div className="badge-still-head">
          <span>{badge.number}</span>
          <span>{badge.city}</span>
        </div>
        <img src={portrait} alt="" width={portraitSize.width} height={portraitSize.height} decoding="async" />
        <p className="badge-still-name">
          {site.firstName}
          <span>{site.lastName}</span>
        </p>
        <p className="badge-still-role">{site.role}</p>
        <p className="badge-still-org">{site.company}</p>
        <p className="badge-still-holo">✦ {badge.pass} ✦</p>
      </div>
    </div>
  );
}
