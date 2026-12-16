import { useEffect, useRef, useState } from 'react';
import { media } from 'virtual:media';
import { offstage } from '../content';
import { withAccent } from '../lib/text';
import { useScrollProgress, useTilt } from '../lib/motion';
import { useReducedMotion } from '../lib/media';

const reel = offstage.reel;
const { stage: stageInfo, radio: radioInfo } = reel.clips;
const stageClip = media(stageInfo.video);
const radioClip = media(radioInfo.video);
const stagePoster = media(stageInfo.poster);
const radioPoster = media(radioInfo.poster);

/**
 * The single-file preview inlines the clips as data URIs. They are turned into Blob URLs, which
 * every browser plays (Safari included), only when the reel gets close to the screen. fetch()
 * decodes them natively, without blocking the page; a manual decode is the fallback.
 * On the published site the clips are plain files (public/media/videos), used as they are.
 */
async function toPlayableUrl(source: string): Promise<{ url: string; created: boolean } | null> {
  if (!source.startsWith('data:')) return { url: source, created: false };
  try {
    const blob = await (await fetch(source)).blob();
    return { url: URL.createObjectURL(blob), created: true };
  } catch {
    try {
      const comma = source.indexOf(',');
      const mime = /^data:([^;,]+)/.exec(source)?.[1] ?? 'video/mp4';
      const binary = atob(source.slice(comma + 1));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return { url: URL.createObjectURL(new Blob([bytes], { type: mime })), created: true };
    } catch {
      return null;
    }
  }
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.2 5.6h2.4L8.1 2.8a.6.6 0 0 1 1 .47v9.46a.6.6 0 0 1-1 .47L4.6 10.4H2.2a.7.7 0 0 1-.7-.7V6.3a.7.7 0 0 1 .7-.7z" fill="currentColor" />
      {on ? (
        <path
          d="M11.1 5.4a3.6 3.6 0 0 1 0 5.2M12.9 3.6a6.2 6.2 0 0 1 0 8.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ) : (
        <path d="M11.2 6.2l3.4 3.6M14.6 6.2l-3.4 3.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      )}
    </svg>
  );
}

/**
 * "Backstage at Les Francofolies": a stage screen and a phone playing two short clips, assembled in 3D
 * by the scroll (--p) and tilted by the mouse. The clips play muted while the reel is on screen and
 * never autoplay with reduced motion. The stage clip has no sound track; the France Bleu clip has
 * one: the sound button, or a click on the clips, restarts it from the beginning with its sound. It
 * plays once with its sound, then goes back to its silent loop. Scrolling away pauses the clips but
 * keeps the visitor's choice: coming back resumes them where they were, with the sound if it was on.
 * There is no visible play/pause button: keyboard users get one that only shows when it has the
 * focus (moving content must stay pausable).
 */
export function Backstage() {
  const stage = useRef<HTMLDivElement>(null);
  const stageVideo = useRef<HTMLVideoElement>(null);
  const radioVideo = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [sources, setSources] = useState<{ stage: string; radio: string } | null>(null);
  const [visible, setVisible] = useState(false);
  // null until the visitor presses the button: then their choice wins over autoplay.
  const [paused, setPaused] = useState<boolean | null>(null);
  // A browser that cannot decode the clips keeps the posters, without the buttons.
  const [failed, setFailed] = useState(false);
  // Sound of the France Bleu clip: off until the visitor asks for it, then kept while scrolling.
  const [soundOn, setSoundOn] = useState(false);

  useScrollProgress(stage, { start: 1, end: 0.3 });
  useTilt(stage, 5);

  // Decode the clips shortly before the reel scrolls into view.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const created: string[] = [];
    let loaded = false;
    let cancelled = false;
    const load = () => {
      if (loaded) return;
      loaded = true;
      Promise.all([toPlayableUrl(stageClip), toPlayableUrl(radioClip)]).then(([stageUrl, radioUrl]) => {
        [stageUrl, radioUrl].forEach((item) => item?.created && created.push(item.url));
        if (cancelled) {
          created.forEach((url) => URL.revokeObjectURL(url));
          return;
        }
        if (stageUrl && radioUrl) setSources({ stage: stageUrl.url, radio: radioUrl.url });
      });
    };
    let io: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'undefined') {
      load();
    } else {
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            load();
            io?.disconnect();
          }
        },
        { rootMargin: '900px 0px' },
      );
      io.observe(el);
    }
    return () => {
      cancelled = true;
      io?.disconnect();
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Plays while any part of the reel is on screen (isIntersecting; the threshold only adds a callback).
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = paused === null ? !reduced : !paused;
  const shouldPlay = Boolean(sources) && visible && running && !failed;

  // On screen the clips play, away they pause (the sound choice stays). A browser that refuses to
  // resume the France Bleu clip with its sound, without a new click: it goes on silently, and the
  // sound button says so.
  useEffect(() => {
    [stageVideo.current, radioVideo.current].forEach((video) => {
      if (!video) return;
      if (!shouldPlay) {
        video.pause();
        return;
      }
      video.play().catch((error: unknown) => {
        if (video !== radioVideo.current || video.muted || (error as { name?: string } | null)?.name !== 'NotAllowedError') return;
        video.muted = true;
        setSoundOn(false);
        video.play().catch(() => undefined);
      });
    });
  }, [shouldPlay, sources]);

  // The muted property follows the state (React only sets it as a property, so it is mirrored here).
  useEffect(() => {
    const video = radioVideo.current;
    if (video) video.muted = !soundOn;
  }, [soundOn, sources]);

  // The handler also acts on the videos directly, inside the click, for browsers that only
  // accept play() during a user gesture.
  const togglePlay = () => {
    const next = !running;
    setPaused(!next);
    [stageVideo.current, radioVideo.current].forEach((video) => {
      if (!video || !video.getAttribute('src')) return;
      if (next) video.play().catch(() => undefined);
      else video.pause();
    });
  };

  // Sound on: the clip restarts from the beginning with its sound, inside the click (browsers only
  // allow sound after a gesture), and the stage clip starts if it was paused. The src attribute is
  // enough: Safari on iPhone may not have loaded the clip yet, and play() loads it. Nothing here ever
  // pauses a clip. Sound off: muted again, the silent loop goes on.
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next && !running) setPaused(false);
    const video = radioVideo.current;
    if (!video || !video.getAttribute('src')) return;
    video.muted = !next;
    if (!next) return;
    video.currentTime = 0;
    video.play().catch(() => undefined);
    const stageClip = stageVideo.current;
    if (visible && stageClip?.getAttribute('src') && stageClip.paused) stageClip.play().catch(() => undefined);
  };

  // Heard once with its sound: back to the silent loop.
  const onRadioEnded = () => {
    setSoundOn(false);
    const video = radioVideo.current;
    if (!video) return;
    video.muted = true;
    video.currentTime = 0;
    if (shouldPlay) video.play().catch(() => undefined);
  };

  return (
    <div id="reel" className="reel" data-playing={shouldPlay ? 'true' : 'false'} data-sound={soundOn && shouldPlay ? 'true' : 'false'}>
      <div className="reel-copy" data-reveal>
        <p className="reel-kicker">{reel.kicker}</p>
        <h3 className="reel-title">{withAccent(reel.title)}</h3>
        <p className="reel-text">{reel.text}</p>
        <ol className="reel-cues">
          {[stageInfo, radioInfo].map((clip) => (
            <li key={clip.cue}>
              <span className="reel-cue" aria-hidden="true">
                {clip.cue}
              </span>
              <span>
                <span className="reel-cue-label">{clip.label}</span>
                {clip.meta && <span className="reel-meta"> {clip.meta}</span>}
              </span>
            </li>
          ))}
        </ol>
        {!failed && (
          <div className="reel-controls">
            <button type="button" className="reel-toggle reel-keyboard-only" onClick={togglePlay} aria-controls="reel-stage">
              {running ? reel.pause : reel.play}
            </button>
            <button
              type="button"
              className="reel-toggle reel-sound"
              onClick={toggleSound}
              aria-controls="reel-stage"
              aria-pressed={soundOn}
            >
              <SoundIcon on={soundOn} />
              {soundOn ? reel.soundOff : reel.soundOn}
            </button>
          </div>
        )}
      </div>

      <div
        ref={stage}
        id="reel-stage"
        className={failed ? 'reel-stage' : 'reel-stage is-clickable'}
        onClick={failed ? undefined : toggleSound}
      >
        <div className="reel-rig">
          <div className="reel-screen">
            <div className="reel-glass">
              <video
                ref={stageVideo}
                className="reel-video"
                src={sources?.stage}
                poster={stagePoster}
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                disableRemotePlayback
                aria-label={stageInfo.alt}
                onError={() => setFailed(true)}
              />
              <span className="reel-led" aria-hidden="true" />
              <span className="reel-cue reel-cue-pin" aria-hidden="true">
                {stageInfo.cue}
              </span>
              {stageInfo.tag && (
                <span className="reel-tag" aria-hidden="true">
                  {stageInfo.tag}
                </span>
              )}
            </div>
          </div>

          <div className="reel-band" aria-hidden="true">
            <span>{reel.band}</span>
          </div>

          <div className="reel-phone">
            <span className="reel-onair" aria-hidden="true">
              {reel.onAir}
            </span>
            <div className="reel-phone-body">
              <div className="reel-phone-screen">
                <video
                  ref={radioVideo}
                  className="reel-video"
                  src={sources?.radio}
                  poster={radioPoster}
                  muted={!soundOn}
                  loop={!soundOn}
                  onEnded={onRadioEnded}
                  playsInline
                  preload="auto"
                  disablePictureInPicture
                  disableRemotePlayback
                  aria-label={radioInfo.alt}
                  onError={() => setFailed(true)}
                />
                <span className="reel-island" aria-hidden="true" />
                <span className="reel-cue reel-cue-pin" aria-hidden="true">
                  {radioInfo.cue}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
