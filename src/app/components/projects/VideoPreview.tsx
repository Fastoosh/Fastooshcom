// Cover image that plays a short silent clip: on hover or keyboard focus with a
// mouse, or once when the tile reaches the middle of the screen on touch
// devices. Nothing is downloaded until then. Visitors who prefer reduced motion
// or are saving data only ever see the cover.
import { useCallback, useEffect, useRef, useState } from 'react';
import { previewClipUrl, retryBunnyThumbnail } from '../../utils/bunnyStream';

const CLIP_SECONDS = 5;
const media = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches;

/** `touchPlays: false` for dense grids, where several tiles would play at once. */
export function usePreviewTrigger<T extends HTMLElement>({ touchPlays = true } = {}) {
  const ref = useRef<T>(null);
  const [active, setActive] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const allowed = !media('(prefers-reduced-motion: reduce)') && !(navigator as any).connection?.saveData;
  const touch = !media('(hover: hover)');

  useEffect(() => {
    if (!allowed || !touch || !touchPlays || !ref.current) return;
    // A thin band across the middle of the screen: about one row at a time.
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '-45% 0px -45% 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [allowed, touch, touchPlays]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = () => {
    if (!allowed || touch) return;
    // Short delay so crossing a tile with the mouse doesn't start a download.
    // Hover and focus can both fire, so never leave an older timer running.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setActive(true), 120);
  };
  const stop = () => {
    if (touch) return;
    window.clearTimeout(timer.current);
    setActive(false);
  };
  return { ref, active, touch, handlers: { onMouseEnter: start, onMouseLeave: stop, onFocus: start, onBlur: stop } };
}

export function VideoPreview({ guid, cover, active, once }: {
  guid: string | null;
  cover: string;
  active: boolean;
  /** Stop after one pass instead of looping. */
  once: boolean;
}) {
  const [showing, setShowing] = useState(false);
  const [finished, setFinished] = useState(false);
  const from = useRef(0);
  const video = useRef<HTMLVideoElement | null>(null);
  // Stable, so React only calls it on mount and unmount.
  const attach = useCallback((el: HTMLVideoElement | null) => {
    if (el) el.muted = true;
    else if (video.current) {
      // Browsers keep downloading a removed video until its source is cleared.
      video.current.removeAttribute('src');
      video.current.load();
    }
    video.current = el;
  }, []);
  useEffect(() => { if (!active) { setShowing(false); setFinished(false); } }, [active]);

  return (
    <>
      <img src={cover} alt="" loading="lazy" decoding="async"
        onError={e => retryBunnyThumbnail(e.currentTarget, img => { img.style.visibility = 'hidden'; })}
        className="absolute inset-0 w-full h-full object-cover" />
      {active && guid && !finished && (
        <video
          ref={attach}
          src={previewClipUrl(guid, once ? 360 : 480)}
          // pointer-events-none: the video must never take the click or focus from the tile.
          muted autoPlay playsInline preload="auto" aria-hidden="true"
          onLoadedMetadata={e => {
            // Skip intros and logo fades: start a fifth of the way in.
            const v = e.currentTarget;
            from.current = v.duration > CLIP_SECONDS * 2 ? v.duration * 0.2 : 0;
            if (from.current) v.currentTime = from.current;
          }}
          onTimeUpdate={e => {
            const v = e.currentTarget;
            if (v.currentTime >= from.current) setShowing(true);
            if (v.currentTime >= from.current + CLIP_SECONDS) {
              if (once) setFinished(true); else v.currentTime = from.current;
            }
          }}
          onEnded={e => {
            if (once) { setFinished(true); return; }
            e.currentTarget.currentTime = from.current;
            e.currentTarget.play().catch(() => {});
          }}
          onError={() => setFinished(true)}
          className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${showing ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </>
  );
}
