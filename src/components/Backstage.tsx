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

function PlayPauseIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="2.5" width="3.6" height="11" rx="1" fill="currentColor" />
      <rect x="9.4" y="2.5" width="3.6" height="11" rx="1" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 2.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L5.2 1.9A.8.8 0 0 0 4 2.6z" fill="currentColor" />
    </svg>
  );
}

/**
 * "Backstage at Les Francofolies": a stage screen and a phone playing two short clips, assembled in 3D
 * by the scroll (--p) and tilted by the mouse. The clips are silent (no sound track at all), play
 * while the reel is on screen, can be paused, and never autoplay with reduced motion.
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

  // Plays only while at least a fifth of the reel is on screen.
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = paused === null ? !reduced : !paused;
  const shouldPlay = Boolean(sources) && visible && running && !failed;

  useEffect(() => {
    [stageVideo.current, radioVideo.current].forEach((video) => {
      if (!video) return;
      if (shouldPlay) video.play().catch(() => undefined);
      else video.pause();
    });
  }, [shouldPlay, sources]);

  // The handler also acts on the videos directly, inside the click, for browsers that only
  // accept play() during a user gesture.
  const togglePlay = () => {
    const next = !running;
    setPaused(!next);
    [stageVideo.current, radioVideo.current].forEach((video) => {
      if (!video || !video.currentSrc) return;
      if (next) video.play().catch(() => undefined);
      else video.pause();
    });
  };

  return (
    <div id="reel" className="reel" data-playing={shouldPlay ? 'true' : 'false'}>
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
          <button type="button" className="reel-toggle" onClick={togglePlay} aria-controls="reel-stage">
            <PlayPauseIcon playing={running} />
            {running ? reel.pause : reel.play}
          </button>
        )}
      </div>

      <div ref={stage} id="reel-stage" className="reel-stage">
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
                  muted
                  loop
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
