import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { picture } from 'virtual:media';
import { gallery } from '../content';
import { useReducedMotion } from '../lib/media';
import { subscribeScroll } from '../lib/scroll';
import { SectionHead } from './SlotChip';

const items = gallery.items;
const COUNT = items.length;
/** Each photo with its web versions (srcSet), its pixel size (3:2 if unknown) and its tiny preview. */
const pictures = items.map((item) => picture(item.image));
const sizes = pictures.map(({ width, height }) => ({ width, height }));
/**
 * On-screen width of a wheel photo, so the browser downloads the right file. The cards are
 * clamp(12.5rem, 21vw, 20rem) high: 200 px up to a 952 px wide window, 21vw up to 1524 px, then 320 px.
 */
const ringSizes = (ratio: number) =>
  `(max-width: 952px) ${Math.round(200 * ratio)}px, (max-width: 1524px) ${(21 * ratio).toFixed(1)}vw, ${Math.round(320 * ratio)}px`;
const GRID_SIZES = '(max-width: 640px) 92vw, 26rem';
const VIEWER_SIZES = '(max-width: 1250px) 92vw, 1152px';
/** Blurred preview behind a photo while it arrives (hidden by the photo once it is there). */
const previewStyle = (index: number) => {
  const preview = pictures[index].placeholder;
  return preview ? { backgroundImage: `url(${preview})` } : undefined;
};
const pad = (value: number) => String(value).padStart(2, '0');
const tagOf = (event: string) => event.split(' · ')[0];

/** Angle in degrees, brought back between -180 and 180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

interface Geometry {
  radius: number;
  /** Angle of each photo around the ring, photo 0 at 0°. */
  angles: number[];
  widths: number[];
  height: number;
}

/** Cruise speed of the wheel, in degrees per second. */
const CRUISE = 6;
/** After a button, a key or a click, the wheel holds the chosen photo this long (ms). */
const HOLD = 2600;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * "Photo call": the photos hang on a 3D wheel (CSS 3D, no WebGL). It never stops under the mouse:
 * it keeps turning, follows the page scroll, and can be grabbed and thrown either way. It then
 * keeps spinning in the direction it was thrown, slowing down to its cruise speed. With a mouse,
 * a vertical drag also tilts the wheel, which springs back when released; a sideways trackpad
 * swipe spins it too. Arrow keys and the buttons move photo by photo; the photos open in a larger
 * view. With reduced motion, it is a simple grid.
 */
export function Gallery() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [coarse, setCoarse] = useState(false);
  /** The photos load ahead of time once the section is near (see below). */
  const [eager, setEager] = useState(false);

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  // Motion state, kept out of React to avoid re-rendering on every frame.
  const geo = useRef<Geometry>({ radius: 600, angles: [], widths: [], height: 300 });
  const motion = useRef({
    theta: 0,
    /** Degrees per second; blends back to the cruise speed when nobody holds the wheel. */
    velocity: -CRUISE,
    /** Way the wheel cruises: the way it was last thrown (-1 or 1). */
    direction: -1,
    /** Vertical tilt in degrees (mouse drag only), springs back to 0. */
    tilt: 0,
    target: null as number | null,
    dragging: false,
    dragged: false,
    /** Keyboard focus inside the wheel (a mouse click does not count): the wheel waits. */
    focused: false,
    inView: false,
    paused: false,
    holdUntil: 0,
    active: 0,
    applied: '',
  });

  useEffect(() => {
    setCoarse(window.matchMedia('(hover: none)').matches);
  }, []);

  // The photos start loading when the section is still two and a half screens away, and are
  // decoded ahead too: whatever the scrolling speed, none of them is still on its way when the
  // wheel turns it to the front.
  useEffect(() => {
    const el = section.current;
    if (!el || eager) return;
    if (typeof IntersectionObserver === 'undefined') {
      setEager(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEager(true);
          io.disconnect();
        }
      },
      { rootMargin: '250% 0px 250% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager]);

  useEffect(() => {
    if (!eager) return;
    section.current?.querySelectorAll<HTMLImageElement>('.ring-front img, .photo-grid-item img').forEach((img) => {
      img.decode?.().catch(() => undefined);
    });
  }, [eager, reduced]);

  useEffect(() => {
    motion.current.paused = paused;
  }, [paused]);

  /** Writes the ring rotation, the shading of each photo and the active photo. */
  const render = useCallback(() => {
    const m = motion.current;
    const g = geo.current;
    const r = ring.current;
    if (!r || g.angles.length !== COUNT) return;
    const transform = `translateZ(${(-g.radius).toFixed(1)}px) rotateX(${m.tilt.toFixed(2)}deg) rotateY(${m.theta.toFixed(3)}deg)`;
    if (transform === m.applied) return;
    m.applied = transform;
    r.style.transform = transform;
    let best = 0;
    let bestDistance = Infinity;
    g.angles.forEach((angle, index) => {
      const facing = wrap(angle + m.theta);
      const card = cards.current[index];
      if (card) card.style.setProperty('--shade', ((1 - Math.cos((facing * Math.PI) / 180)) / 2).toFixed(3));
      if (Math.abs(facing) < bestDistance) {
        bestDistance = Math.abs(facing);
        best = index;
      }
    });
    if (best !== m.active) {
      m.active = best;
      setActive(best);
    }
  }, []);

  /** Ring geometry from the photo height set in CSS: each photo takes the arc its width needs. */
  const layout = useCallback(() => {
    const s = stage.current;
    const first = cards.current[0];
    if (!s || !first) return;
    const height = first.offsetHeight || 300;
    const gap = height * 0.14;
    const widths = sizes.map((size) => (height * size.width) / size.height);
    const total = widths.reduce((sum, w) => sum + w + gap, 0);
    const radius = total / (2 * Math.PI);
    const angles: number[] = [];
    let run = 0;
    widths.forEach((w) => {
      angles.push(((run + w / 2) / radius) * (180 / Math.PI));
      run += w + gap;
    });
    const offset = angles[0];
    geo.current = { radius, angles: angles.map((a) => a - offset), widths, height };
    s.style.setProperty('--radius', `${radius.toFixed(1)}px`);
    cards.current.forEach((card, index) => {
      if (!card) return;
      card.style.width = `${widths[index].toFixed(1)}px`;
      card.style.marginLeft = `${(-widths[index] / 2).toFixed(1)}px`;
      card.style.transform = `rotateY(${geo.current.angles[index].toFixed(3)}deg) translateZ(${radius.toFixed(1)}px)`;
    });
    motion.current.applied = '';
    render();
  }, [render]);

  useLayoutEffect(() => {
    if (reduced) return;
    layout();
    const s = stage.current;
    if (!s || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => layout());
    ro.observe(s);
    return () => ro.disconnect();
  }, [layout, reduced]);

  /** Angle that brings photo `index` to the front, as close as possible to the current one. */
  const thetaFor = (index: number) => {
    const m = motion.current;
    const base = -geo.current.angles[index];
    return m.theta + wrap(base - m.theta);
  };

  const rotateTo = useCallback((index: number) => {
    const m = motion.current;
    const next = ((index % COUNT) + COUNT) % COUNT;
    m.velocity = 0;
    m.target = thetaFor(next);
    m.holdUntil = performance.now() + HOLD;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animation loop: runs only while the ring is on screen.
  useEffect(() => {
    if (reduced) return;
    const s = stage.current;
    if (!s) return;
    const m = motion.current;
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!m.dragging) {
        if (m.target !== null) {
          // Going to a chosen photo (buttons, keys, click).
          m.theta += (m.target - m.theta) * (1 - Math.exp(-dt * 7));
          if (Math.abs(m.target - m.theta) < 0.02) {
            m.theta = m.target;
            m.target = null;
          }
        } else {
          // Free wheel: a throw slows down smoothly to the cruise speed, in the way it was thrown.
          const waiting = m.paused || m.focused || now < m.holdUntil;
          const cruise = waiting ? 0 : CRUISE * m.direction;
          m.velocity += (cruise - m.velocity) * (1 - Math.exp(-dt * (Math.abs(m.velocity) > 60 ? 1.1 : 2.2)));
          m.theta += m.velocity * dt;
          // Paused: once it has slowed down, it settles on the nearest photo.
          if (m.paused && m.velocity !== 0 && Math.abs(m.velocity) < 3) {
            m.velocity = 0;
            m.target = thetaFor(m.active);
          }
        }
        if (m.tilt !== 0) {
          m.tilt *= Math.exp(-dt * 6);
          if (Math.abs(m.tilt) < 0.01) m.tilt = 0;
        }
      }
      render();
      raf = m.inView ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(([entry]) => {
      m.inView = entry.isIntersecting;
      if (m.inView && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(s);

    // The page scroll turns the ring a little (not while the rotation is paused).
    let lastY = window.scrollY;
    const unsubscribe = subscribeScroll(({ y }) => {
      const delta = y - lastY;
      lastY = y;
      if (!m.inView || m.dragging || m.paused || Math.abs(delta) > 400) return;
      m.theta -= delta * 0.06;
      if (m.target !== null) m.target -= delta * 0.06;
    });

    return () => {
      io.disconnect();
      unsubscribe();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, render]);

  // Grab, drag and throw, either way (pointer events; vertical page scrolling stays native on touch).
  useEffect(() => {
    if (reduced) return;
    const s = stage.current;
    if (!s) return;
    const m = motion.current;
    let startX = 0;
    let startY = 0;
    let startTheta = 0;
    let startTilt = 0;
    let pointerId = -1;
    let canTilt = false;
    let samples: { x: number; t: number }[] = [];

    const degPerPx = () => 180 / (Math.PI * geo.current.radius);

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      startTheta = m.theta;
      startTilt = m.tilt;
      canTilt = event.pointerType !== 'touch';
      samples = [{ x: event.clientX, t: performance.now() }];
      m.dragging = true;
      m.dragged = false;
      m.target = null;
      // Grabbing the wheel catches it.
      m.velocity = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (!m.dragging || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!m.dragged && Math.hypot(dx, canTilt ? dy : 0) > 6) {
        m.dragged = true;
        s.classList.add('is-dragging');
        try {
          s.setPointerCapture(pointerId);
        } catch {
          /* the pointer may already be gone */
        }
      }
      if (!m.dragged) return;
      m.theta = startTheta + dx * degPerPx();
      if (canTilt) m.tilt = clamp(startTilt - dy * 0.16, -24, 24);
      const now = performance.now();
      samples.push({ x: event.clientX, t: now });
      samples = samples.filter((sample) => now - sample.t < 120);
    };
    const end = (event: PointerEvent, cancelled: boolean) => {
      if (!m.dragging || event.pointerId !== pointerId) return;
      m.dragging = false;
      s.classList.remove('is-dragging');
      if (!m.dragged) return;
      // A click may follow the drag: ignore it, then forget the drag.
      window.setTimeout(() => {
        m.dragged = false;
      }, 0);
      const first = samples[0];
      const lastSample = samples[samples.length - 1];
      const dt = lastSample && first ? (lastSample.t - first.t) / 1000 : 0;
      const v = !cancelled && dt > 0.01 ? ((lastSample.x - first.x) / dt) * degPerPx() : 0;
      m.velocity = clamp(v, -900, 900);
      // The wheel goes on the way it was thrown, or the way it was last pulled.
      const moved = event.clientX - startX;
      if (Math.abs(m.velocity) > 8) m.direction = Math.sign(m.velocity);
      else if (Math.abs(moved) > 6) m.direction = Math.sign(moved);
      m.holdUntil = 0;
    };
    const onUp = (event: PointerEvent) => end(event, false);
    const onCancel = (event: PointerEvent) => end(event, true);
    // On iOS, touch-action: pan-y does not keep a swipe sideways (WebKit bug 232545): a little vertical
    // drift hands it to the page, which moves while the wheel lets go. So once a one-finger swipe on the
    // wheel has clearly gone sideways, the page stays still until the finger lifts. A swipe that starts
    // up or down remains an ordinary page scroll, and two fingers still zoom.
    let touchX = 0;
    let touchY = 0;
    let axis: 'x' | 'y' | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      axis = event.touches.length === 1 && touch ? null : 'y';
      if (touch) {
        touchX = touch.clientX;
        touchY = touch.clientY;
      }
    };
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (event.touches.length !== 1 || !touch) {
        axis = 'y';
        return;
      }
      if (axis === null) {
        const dx = touch.clientX - touchX;
        const dy = touch.clientY - touchY;
        if (dx * dx + dy * dy < 25) return;
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (axis === 'x' && event.cancelable) event.preventDefault();
    };
    // A sideways trackpad swipe (or a tilting mouse wheel) spins it too; vertical scrolling stays the page's.
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || event.deltaX === 0) return;
      event.preventDefault();
      const px = event.deltaMode === 1 ? event.deltaX * 16 : event.deltaX;
      m.target = null;
      m.theta -= px * degPerPx();
      m.velocity = clamp(-px * degPerPx() * 30, -500, 500);
      m.direction = px > 0 ? -1 : 1;
      m.holdUntil = 0;
    };

    s.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    s.addEventListener('wheel', onWheel, { passive: false });
    s.addEventListener('touchstart', onTouchStart, { passive: true });
    s.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      s.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      s.removeEventListener('wheel', onWheel);
      s.removeEventListener('touchstart', onTouchStart);
      s.removeEventListener('touchmove', onTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const openViewer = (index: number) => {
    setViewing(index);
    const d = dialog.current;
    if (d && !d.open) {
      d.showModal();
      document.documentElement.classList.add('is-locked');
    }
  };

  const onCardClick = (index: number) => {
    const m = motion.current;
    if (m.dragged) {
      m.dragged = false;
      return;
    }
    // Any photo opens in the large view; the ring turns to it behind the view.
    if (!reduced && index !== m.active) rotateTo(index);
    openViewer(index);
  };

  const focusCard = (index: number) => {
    const next = ((index % COUNT) + COUNT) % COUNT;
    cards.current[next]?.focus();
    rotateTo(next);
  };

  const onRingKey = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusCard(active + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusCard(active - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusCard(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusCard(COUNT - 1);
    }
  };

  const closeViewer = () => dialog.current?.close();
  const onDialogClose = () => {
    document.documentElement.classList.remove('is-locked');
    const index = viewing ?? active;
    setViewing(null);
    if (!reduced) rotateTo(index);
    cards.current[index]?.focus({ preventScroll: true });
  };
  const step = (delta: number) => setViewing((value) => (((value ?? 0) + delta) % COUNT + COUNT) % COUNT);

  const current = items[active];
  const shown = viewing === null ? null : items[viewing];

  return (
    <section ref={section} id="photos" className="section gallery" aria-labelledby="photos-title">
      <div className="gallery-glow" aria-hidden="true" />
      <div className="shell gallery-head">
        <SectionHead slot={gallery.slot} id="photos-title">
          {gallery.title}
        </SectionHead>
        <div className="gallery-intro" data-reveal>
          <p>{gallery.intro}</p>
          {!reduced && <p className="gallery-hint">{coarse ? gallery.hintTouch : gallery.hint}</p>}
        </div>
      </div>

      {reduced ? (
        <ul className="shell photo-grid">
          {items.map((item, index) => {
            const pic = pictures[index];
            return (
              <li key={`${item.image}-${index}`}>
                <button type="button" className="photo-grid-item" onClick={() => onCardClick(index)}>
                  <img
                    src={pic.src}
                    srcSet={pic.srcSet}
                    sizes={pic.srcSet ? GRID_SIZES : undefined}
                    alt={item.alt}
                    width={pic.width}
                    height={pic.height}
                    loading={eager ? 'eager' : 'lazy'}
                    decoding="async"
                    style={previewStyle(index)}
                  />
                  <span className="photo-grid-caption">
                    <small>{item.event}</small>
                    {item.caption}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <div
            ref={stage}
            className="ring-stage"
            role="group"
            aria-roledescription="carousel"
            aria-label={`${gallery.title} ${COUNT} photos`}
            onKeyDown={onRingKey}
            onFocus={(event) => {
              motion.current.focused = event.target.matches(':focus-visible');
            }}
            onBlur={() => {
              motion.current.focused = false;
            }}
          >
            <div className="ring-floor" aria-hidden="true" />
            <div ref={ring} className="ring">
              {items.map((item, index) => {
                const pic = pictures[index];
                return (
                  <button
                    key={`${item.image}-${index}`}
                    ref={(el) => {
                      cards.current[index] = el;
                    }}
                    type="button"
                    className={`ring-card ${index === active ? 'is-front' : ''}`}
                    tabIndex={index === active ? 0 : -1}
                    aria-label={`${item.caption}, ${item.event}. ${pad(index + 1)} of ${pad(COUNT)}.`}
                    aria-describedby="photos-ring-help"
                    onClick={() => onCardClick(index)}
                    onFocus={() => {
                      if (index !== motion.current.active) rotateTo(index);
                    }}
                  >
                    <span className="ring-face ring-front">
                      {/* The button's label is what screen readers announce; the alt text is for search engines. */}
                      <img
                        src={pic.src}
                        srcSet={pic.srcSet}
                        sizes={pic.srcSet ? ringSizes(pic.width / pic.height) : undefined}
                        alt={item.alt}
                        width={pic.width}
                        height={pic.height}
                        loading={eager ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                        style={previewStyle(index)}
                      />
                      <span className="ring-tag">{tagOf(item.event)}</span>
                      <span className="ring-zoom" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="16" height="16">
                          <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </span>
                    </span>
                    <span className="ring-face ring-back" aria-hidden="true">
                      <span className="ring-back-mark">ST</span>
                      <span className="ring-back-label">
                        {gallery.slot.label} · Nº {pad(index + 1)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <p id="photos-ring-help" className="sr-only">
            Use the left and right arrow keys to change photo, and Enter to enlarge it. With a mouse, drag the wheel to spin it either way.
          </p>

          <div className="shell ring-bar">
            <p className="ring-caption">
              <span className="ring-count">
                {pad(active + 1)} / {pad(COUNT)}
              </span>
              <span className="ring-caption-text">
                <small>{current.event}</small>
                <span>{current.caption}</span>
              </span>
            </p>
            <div className="ring-controls">
              <button type="button" className="ring-btn" aria-label={gallery.prev} onClick={() => rotateTo(active - 1)}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="ring-btn" aria-label={gallery.next} onClick={() => rotateTo(active + 1)}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="ring-btn ring-btn-text"
                aria-label={paused ? gallery.playLabel : gallery.pauseLabel}
                onClick={() => setPaused((value) => !value)}
              >
                {paused ? gallery.play : gallery.pause}
              </button>
              <button type="button" className="ring-btn ring-btn-text ring-btn-open" onClick={() => openViewer(active)}>
                {gallery.open}
              </button>
            </div>
          </div>
        </>
      )}

      <dialog
        ref={dialog}
        className="lightbox"
        aria-labelledby="lightbox-caption"
        onClose={onDialogClose}
        onClick={(event) => {
          if (event.target === dialog.current) closeViewer();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        {shown && viewing !== null && (
          <div className="lightbox-inner">
            <figure className="lightbox-figure">
              <img
                key={`${shown.image}-${viewing}`}
                src={pictures[viewing].src}
                srcSet={pictures[viewing].srcSet}
                sizes={pictures[viewing].srcSet ? VIEWER_SIZES : undefined}
                alt={shown.alt}
                width={sizes[viewing].width}
                height={sizes[viewing].height}
                style={previewStyle(viewing)}
              />
              <figcaption id="lightbox-caption">
                <small>{shown.event}</small>
                {shown.caption}
              </figcaption>
            </figure>
            <div className="lightbox-bar">
              <button type="button" className="ring-btn" aria-label={gallery.prev} onClick={() => step(-1)}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span className="lightbox-count">
                {gallery.counter} {pad(viewing + 1)} / {pad(COUNT)}
              </span>
              <button type="button" className="ring-btn" aria-label={gallery.next} onClick={() => step(1)}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="ring-btn ring-btn-text" onClick={closeViewer} autoFocus>
                {gallery.close}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
