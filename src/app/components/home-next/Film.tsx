// A silent film that plays while it is on screen. With `spill`, the colours at
// its edges continue over the whole section behind it, so it has no visible frame.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { BUNNY_CDN_HOSTNAME } from '../../utils/videoProvider';
import { retryBunnyThumbnail } from '../../utils/bunnyStream';
import { canAutoplay, useInView } from './hooks';

export const clipUrl = (guid: string, height: 360 | 480 | 720) => `https://${BUNNY_CDN_HOSTNAME}/${guid}/play_${height}p.mp4`;

const COLS = 96, ROWS = 64;

/** Stretches the film's outer pixels from its box to the edges of the section. */
function paintSpill(ctx: CanvasRenderingContext2D, v: HTMLVideoElement, film: DOMRect, area: DOMRect) {
  const sx = COLS / area.width, sy = ROWS / area.height;
  const x0 = (film.left - area.left) * sx, x1 = (film.right - area.left) * sx;
  const y0 = (film.top - area.top) * sy, y1 = (film.bottom - area.top) * sy;
  const vw = v.videoWidth, vh = v.videoHeight;
  const ew = vw * 0.012, eh = vh * 0.012; // strip just inside the edge
  // Wide film across the whole screen (phones): anything crossing its top or bottom edge
  // would streak through the text, so the calm left edge colours everything.
  if (film.width > area.width * 0.85 && film.width > film.height * 1.2) {
    ctx.drawImage(v, 0.5 * ew, 0, ew, vh, 0, 0, COLS, ROWS);
    return;
  }
  const X = [[0, x0, ew, ew], [x0, x1, 0, vw], [x1, COLS, vw - 2 * ew, ew]];
  const Y = [[0, y0, eh, eh], [y0, y1, 0, vh], [y1, ROWS, vh - 2 * eh, eh]];
  for (const [dx, dx2, vx, w] of X) for (const [dy, dy2, vy, h] of Y) {
    if (dx2 - dx > 0.01 && dy2 - dy > 0.01) ctx.drawImage(v, vx, vy, w, h, dx - 0.3, dy - 0.3, dx2 - dx + 0.6, dy2 - dy + 0.6);
  }
}

export function Film({ guid, cover, height = 480, from = 0, spill, paused = false, ready = false, className = '' }: {
  guid: string | null; cover?: string; height?: 360 | 480 | 720;
  /** Where to start the first time, as a share of the length. */
  from?: number;
  /** The section to colour. */
  spill?: RefObject<HTMLElement | null>;
  /** On screen but hidden behind something. */
  paused?: boolean;
  /** Load now, before it is on screen. */
  ready?: boolean;
  className?: string;
}) {
  const wrap = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const near = useInView(wrap, '60% 0px', true);
  const inView = useInView(wrap, '-10% 0px') && !paused;
  const [allowed] = useState(canAutoplay);
  const [showing, setShowing] = useState(false);
  const load = allowed && (near || ready) && !!guid;

  const attach = useCallback((el: HTMLVideoElement | null) => {
    if (el) el.muted = true;
    else if (video.current) { video.current.removeAttribute('src'); video.current.load(); }
    video.current = el;
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (inView) v.play().catch(() => {}); else v.pause();
  }, [inView, load]);

  useEffect(() => {
    const area = spill?.current;
    if (!area || !inView || !load) return;
    let c = canvas.current;
    if (!c) {
      c = document.createElement('canvas');
      c.width = COLS; c.height = ROWS;
      c.className = 'hn-spill';
      c.setAttribute('aria-hidden', 'true');
      area.prepend(c);
      canvas.current = c;
    }
    const ctx = c.getContext('2d');
    let raf = 0, skip = false;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      skip = !skip;
      const v = video.current, box = wrap.current;
      if (skip || !ctx || !v || !box || v.readyState < 2 || v.paused) return;
      try { paintSpill(ctx, v, box.getBoundingClientRect(), area.getBoundingClientRect()); c!.style.opacity = '1'; }
      catch { cancelAnimationFrame(raf); }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [spill, inView, load]);
  useEffect(() => () => { canvas.current?.remove(); canvas.current = null; }, []);

  return (
    <span ref={wrap} className={`hn-film ${className}`}>
      {cover && <img src={cover} alt="" loading="lazy" decoding="async" onError={e => retryBunnyThumbnail(e.currentTarget, i => { i.style.visibility = 'hidden'; })} />}
      {load && (
        <video ref={attach} src={clipUrl(guid!, height)} crossOrigin="anonymous" muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1}
          style={{ opacity: showing ? 1 : 0 }}
          onLoadedMetadata={e => { if (from) e.currentTarget.currentTime = e.currentTarget.duration * from; }}
          onPlaying={() => setShowing(true)} />
      )}
    </span>
  );
}
