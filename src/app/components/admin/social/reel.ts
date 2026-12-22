// Social videos: a project's films in a grid, made and exported in the browser.
// A "recipe" says which moments of which films play in which tile, and how
// they change. The same recipe renders in every format.
import {
  ALL_FORMATS, CanvasSink, CustomSource, Input, UrlSource,
  type InputVideoTrack,
} from 'mediabunny';
import { BUNNY_CDN_HOSTNAME, getBunnyVideoGuid } from '../../../utils/videoProvider';
import { loadRecord, saveRecord } from './socialStore';
import { isBlocked, isFavourite } from './shotPrefs';

export type Format = '16:9' | '1:1' | '4:5' | '9:16';
export const FORMATS: Record<Format, { w: number; h: number; label: string; where: string }> = {
  '16:9': { w: 1920, h: 1080, label: 'Landscape 16:9', where: 'LinkedIn, YouTube, website' },
  '1:1':  { w: 1080, h: 1080, label: 'Square 1:1', where: 'LinkedIn and Instagram feed' },
  '4:5':  { w: 1080, h: 1350, label: 'Portrait 4:5', where: 'Instagram and LinkedIn feed' },
  '9:16': { w: 1080, h: 1920, label: 'Vertical 9:16', where: 'Stories, Reels, TikTok, Shorts' },
};

export type Transition = 'cut' | 'fade' | 'slide' | 'zoom';
export type Ease = 'linear' | 'smooth' | 'out' | 'snappy';
export type WaveOrder = 'together' | 'rows' | 'diagonal' | 'random';

/** One moment of a film: from `start`, for `length` seconds. */
export interface Clip { video: string; start: number; length: number }

export interface Recipe {
  format: Format;
  cols: number; rows: number;
  /** 'fill': tiles cover the frame (cropped). 'fit': tiles stay 16:9 on the background. */
  fit: 'fill' | 'fit';
  gap: number;        // px at the format's size
  radius: number;     // px
  background: string; // hex
  /** Each tile plays its clips one after another. */
  tiles: Clip[][];
  transition: Transition;
  transitionLength: number; // s
  ease: Ease;
  /** Tiles change one after another, this many seconds apart. */
  wave: number;
  waveOrder: WaveOrder;
  /** Opening, name, ending, end card and loop (story.ts). Older recipes have none. */
  story?: import('./story').Story;
}

// ── Videos on Bunny ──────────────────────────────────────────────────────────

const HEIGHTS = [360, 480, 720, 1080] as const;
/** The smallest size that stays sharp in a tile this wide. */
export const mp4For = (video: string, tileWidth: number) => {
  const guid = getBunnyVideoGuid(video);
  if (!guid) return null;
  const h = HEIGHTS.find(x => (x * 16) / 9 >= tileWidth * 0.95) ?? 1080;
  return { guid, url: (q: number) => `https://${BUNNY_CDN_HOSTNAME}/${guid}/play_${q}p.mp4`, height: h };
};

/** Reads a film in 256 KiB blocks, fetching only the blocks asked for.
 *  The usual reader fetches ahead by up to 8 MiB, which is right for playing a
 *  film through but wastes most of the download when only a second or two of
 *  each film is needed, as in a reel. */
const BLOCK = 256 * 1024;
function blockSource(url: string) {
  const blocks = new Map<number, Promise<Uint8Array>>();
  let size = 0;
  const fetchRun = async (a: number, b: number) => {
    const to = Math.min(size, (b + 1) * BLOCK) - 1;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url, { headers: { Range: `bytes=${a * BLOCK}-${to}` } });
        if (res.status !== 206) throw new Error(`${res.status}`);
        return new Uint8Array(await res.arrayBuffer());
      } catch (e) { if (attempt >= 2) throw e; await new Promise(go => setTimeout(go, 500 * (attempt + 1))); }
    }
  };
  const want = (a: number, b: number) => {
    for (let i = a; i <= b; i++) {
      if (blocks.has(i)) continue;
      let j = i;
      while (j < b && !blocks.has(j + 1)) j++;
      const first = i, run = fetchRun(i, j);
      for (let k = i; k <= j; k++) {
        const p = run.then(buf => buf.subarray((k - first) * BLOCK, (k - first + 1) * BLOCK));
        p.catch(() => blocks.delete(k));
        blocks.set(k, p);
      }
      i = j;
    }
    // Keep at most 64 blocks (16 MiB) per film; the oldest go first.
    for (const k of blocks.keys()) { if (blocks.size <= 64) break; if (k < a || k > b) blocks.delete(k); }
  };
  return new CustomSource({
    // Bunny does not let the page read Content-Range, so the size comes from HEAD.
    getSize: async () => {
      const res = await fetch(url, { method: 'HEAD' });
      size = Number(res.headers.get('Content-Length'));
      if (!res.ok || !size) throw new Error('No file size');
      return size;
    },
    read: async (start, end) => {
      const a = Math.floor(start / BLOCK), b = Math.floor((end - 1) / BLOCK);
      want(a, b);
      const parts = await Promise.all(Array.from({ length: b - a + 1 }, (_, n) => blocks.get(a + n)!));
      // Always a copy: the reader may take over the bytes it is given.
      if (a === b) return parts[0].slice(start - a * BLOCK, end - a * BLOCK);
      const out = new Uint8Array(end - start);
      parts.forEach((part, n) => {
        const at = (a + n) * BLOCK;
        const from = Math.max(start, at), to = Math.min(end, at + part.length);
        if (to > from) out.set(part.subarray(from - at, to - at), from - start);
      });
      return out;
    },
    maxCacheSize: 4 * 2 ** 20,
  });
}

const inputs = new Map<string, Promise<{ input: Input; track: InputVideoTrack; duration: number }>>();
/** Opens a film, trying a smaller size when Bunny did not make the one asked.
 *  `short`: only short moments will be read (see blockSource). */
export function openVideo(video: string, tileWidth: number, short = false) {
  const m = mp4For(video, tileWidth);
  if (!m) return Promise.reject(new Error('Not a Bunny video'));
  const key = `${m.guid}@${m.height}${short ? ' short' : ''}`;
  if (!inputs.has(key)) {
    inputs.set(key, (async () => {
      const tries = [m.height, ...HEIGHTS.filter(h => h !== m.height).sort((a, b) => Math.abs(a - m.height) - Math.abs(b - m.height))];
      let last: unknown;
      for (const h of tries) {
        try {
          const input = new Input({ formats: ALL_FORMATS, source: short ? blockSource(m.url(h)) : new UrlSource(m.url(h)) });
          const track = await input.getPrimaryVideoTrack();
          if (!track) throw new Error('No picture');
          return { input, track, duration: await input.computeDuration() };
        } catch (e) { last = e; }
      }
      inputs.delete(key);
      throw last;
    })());
  }
  return inputs.get(key)!;
}

// ── Finding good moments ─────────────────────────────────────────────────────

export interface Analysis {
  video: string; duration: number; step: number; motion: number[]; usable: boolean[];
  /** A tiny grey picture of each sampled frame, to spot the same scene twice. */
  prints: Uint8Array[];
}
const analysed = new Map<string, Promise<Analysis>>();

/** Looks at four small frames a second: how much moves, and which frames are
 *  black, blank or held still (fades, logos, end cards). */
export function analyse(video: string): Promise<Analysis> {
  if (!analysed.has(video)) {
    analysed.set(video, (async () => {
      const saved = await loadAnalysis(video);
      if (saved) return saved;
      const a = await look(video);
      storeAnalysis(a);
      return a;
    })().catch(e => { analysed.delete(video); throw e; }));
  }
  return analysed.get(video)!;
}

// Each film is looked at once: the result is kept on the server (a few KB).
// Change the version when the way films are looked at changes.
const ANALYSIS_VERSION = 1;
const analysisId = (video: string) => `__a${ANALYSIS_VERSION}_${getBunnyVideoGuid(video)}`;
interface Packed { d: number; s: number; m: number[]; u: string; p: string }
async function loadAnalysis(video: string): Promise<Analysis | null> {
  if (!getBunnyVideoGuid(video)) return null;
  try {
    const p = (await loadRecord<Packed>(analysisId(video)))?.setup;
    if (!p?.p) return null;
    const bytes = Uint8Array.from(atob(p.p), c => c.charCodeAt(0));
    const prints = Array.from({ length: bytes.length / 48 }, (_, i) => bytes.slice(i * 48, i * 48 + 48));
    return { video, duration: p.d, step: p.s, motion: p.m, usable: [...p.u].map(c => c === '1'), prints };
  } catch { return null; }
}
function storeAnalysis(a: Analysis) {
  const all = new Uint8Array(a.prints.length * 48);
  a.prints.forEach((p, i) => all.set(p, i * 48));
  let bin = '';
  for (let i = 0; i < all.length; i++) bin += String.fromCharCode(all[i]);
  const packed: Packed = { d: a.duration, s: a.step, m: a.motion.map(x => Math.round(x * 1e4) / 1e4), u: a.usable.map(x => (x ? '1' : '0')).join(''), p: btoa(bin) };
  saveRecord(analysisId(a.video), { setup: packed }).catch(() => {});
}

/** Looks at four small frames a second (see analyse). */
async function look(video: string): Promise<Analysis> {
  const { track, duration } = await openVideo(video, 640);
  const step = 0.25, W = 48, H = 27;
  const sink = new CanvasSink(track, { width: W, height: H, fit: 'fill', poolSize: 2 });
  const times: number[] = [];
  for (let t = 0; t < duration - 0.05; t += step) times.push(t);
  const scratch = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })!;
  let prev: Uint8ClampedArray | null = null;
  const motion: number[] = [], usable: boolean[] = [], prints: Uint8Array[] = [];
  for await (const frame of sink.canvasesAtTimestamps(times)) {
    if (!frame) { motion.push(0); usable.push(false); prints.push(new Uint8Array(48)); continue; }
    scratch.drawImage(frame.canvas, 0, 0);
    const px = scratch.getImageData(0, 0, W, H).data;
    let sum = 0, sq = 0, diff = 0;
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      sum += l; sq += l * l;
      if (prev) diff += Math.abs(px[i] - prev[i]) + Math.abs(px[i + 1] - prev[i + 1]) + Math.abs(px[i + 2] - prev[i + 2]);
    }
    const n = px.length / 4, mean = sum / n, spread = Math.sqrt(Math.max(0, sq / n - mean * mean));
    motion.push(prev ? diff / (n * 3 * 255) : 0);
    // Black, or one flat colour: nothing to show.
    usable.push(mean > 14 && spread > 6);
    prev = new Uint8ClampedArray(px);
    const print = new Uint8Array(48); // 8 × 6 blocks of 6 × 4.5 px
    for (let b = 0; b < 48; b++) {
      let sum = 0, n = 0;
      const bx = (b % 8) * 6, by = Math.floor(b / 8) * 4.5;
      for (let y = Math.floor(by); y < Math.min(H, Math.floor(by + 4.5)); y++) for (let x = bx; x < bx + 6; x++) {
        const i = (y * W + x) * 4; sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++;
      }
      print[b] = n ? sum / n : 0;
    }
    prints.push(print);
  }
  return { video, duration, step, motion, usable, prints };
}

/** How good a moment is: movement, with nothing black or blank in it. */
function scoreAt(a: Analysis, start: number, length: number) {
  const i0 = Math.floor(start / a.step), i1 = Math.min(a.motion.length, Math.ceil((start + length) / a.step));
  if (i1 - i0 < 2) return -1;
  let m = 0, still = 0, bad = 0;
  for (let i = i0; i < i1; i++) {
    m += Math.min(a.motion[i], 0.25);
    if (a.motion[i] < 0.002) still++;
    if (!a.usable[i]) bad++;
  }
  const n = i1 - i0;
  if (bad / n > 0.15) return -1;
  if (isBlocked(a.video, start, start + length)) return -1;
  const favourite = isFavourite(a.video, start, start + length) ? 0.5 : 0;
  // The last seconds are usually the logo or the end card.
  const endsLate = start + length > a.duration - Math.min(3, a.duration * 0.08) && a.duration > length * 2;
  return favourite + m / n - (still / n) * 0.03 - (endsLate ? 0.02 : 0);
}

/** The middle frame of a moment, as a tiny picture. */
const printOf = (a: Analysis, c: Clip) => a.prints[Math.min(a.prints.length - 1, Math.floor((c.start + c.length / 2) / a.step))];
/** True when two moments show nearly the same picture (another language version, a repeated shot). */
export const alike = (p: Uint8Array | undefined, q: Uint8Array | undefined) => {
  if (!p || !q) return false;
  let d = 0;
  for (let i = 0; i < p.length; i++) d += Math.abs(p[i] - q[i]);
  return d / p.length < 14;
};

/** The best `count` moments of one film, in the film's order: not overlapping,
 *  and not showing the same picture twice. May return fewer when the film is short. */
export function bestMoments(a: Analysis, count: number, length: number): Clip[] {
  const L = Math.min(length, a.duration);
  const options: { start: number; score: number }[] = [];
  for (let s = 0; s + L <= a.duration + 0.01; s += 0.5) options.push({ start: s, score: scoreAt(a, s, L) });
  options.sort((x, y) => y.score - x.score);
  const chosen: Clip[] = [];
  // First without overlap; then, if more are needed, half-overlapping ones.
  for (const spacing of [L, L / 2]) {
    for (const o of options) {
      if (chosen.length >= count) break;
      if (isBlocked(a.video, o.start, o.start + L)) continue;
      if (o.score < 0 && chosen.length) break;
      const c = { video: a.video, start: round(o.start), length: L };
      if (chosen.every(x => Math.abs(x.start - o.start) >= spacing && !alike(printOf(a, x), printOf(a, c)))) chosen.push(c);
    }
  }
  if (!chosen.length) chosen.push({ video: a.video, start: 0, length: L });
  return chosen.sort((x, y) => x.start - y.start);
}

/** The whole film in order, cut in `count` equal parts (its own end card left out). */
export function filmInOrder(a: Analysis, count: number, length: number): Clip[] {
  let end = a.duration;
  // Stop before the closing frames when they are still.
  for (let i = a.motion.length - 1; i > 0 && end > a.duration * 0.85; i--) { if (a.motion[i] > 0.004) break; end = i * a.step; }
  const L = Math.min(length, end / count);
  const step = count > 1 ? (end - L) / (count - 1) : 0;
  return Array.from({ length: count }, (_, i) => ({ video: a.video, start: round(i * step), length: round(L) }));
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A first draft: moments spread over the tiles, screen after screen, in order.
 *  Only the last screen repeats moments, when there are not enough to fill it. */
export function draftTiles(moments: Clip[], cols: number, rows: number, screens?: number): Clip[][] {
  const n = cols * rows;
  const count = screens ?? Math.max(1, Math.ceil(moments.length / n));
  const tiles: Clip[][] = Array.from({ length: n }, () => []);
  for (let s = 0; s < count; s++) for (let k = 0; k < n; k++) {
    const m = moments[(s * n + k) % Math.max(1, moments.length)];
    if (m) tiles[k].push({ ...m });
  }
  return tiles;
}

/** The best moment of each film, best first. Films that show the same picture
 *  as one already chosen (another language version) come last. */
export async function momentsOfAll(videos: string[], length: number, onProgress?: (done: number) => void) {
  let done = 0;
  const out = await Promise.all(videos.map(async v => {
    try {
      const a = await analyse(v);
      const [clip] = bestMoments(a, 1, length);
      return { clip, score: scoreAt(a, clip.start, clip.length), print: printOf(a, clip) };
    } catch { return null; } finally { onProgress?.(++done); }
  }));
  const ranked = out.filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => b.score - a.score);
  const kept: typeof ranked = [], twins: typeof ranked = [];
  /** Each look-alike film, and the film it looks like. */
  const twinOf: Record<string, string> = {};
  for (const x of ranked) {
    const k = kept.find(k => alike(k.print, x.print));
    if (k) { twins.push(x); twinOf[x.clip.video] = k.clip.video; } else kept.push(x);
  }
  return { moments: [...kept, ...twins].map(x => x.clip), alike: twins.length, twinOf };
}

// ── Layout and timing ────────────────────────────────────────────────────────

export interface Cell { x: number; y: number; w: number; h: number; order: number }

export function layout(r: Recipe): { W: number; H: number; cells: Cell[] } {
  const { w: W, h: H } = FORMATS[r.format];
  const { cols, rows, gap } = r;
  let cw: number, ch: number, ox: number, oy: number;
  if (r.fit === 'fill') {
    cw = (W - gap * (cols + 1)) / cols; ch = (H - gap * (rows + 1)) / rows;
    ox = gap; oy = gap;
  } else {
    const margin = Math.max(gap, Math.round(Math.min(W, H) * 0.04));
    cw = Math.min((W - margin * 2 - gap * (cols - 1)) / cols, ((H - margin * 2 - gap * (rows - 1)) / rows) * 16 / 9);
    ch = cw * 9 / 16;
    ox = (W - (cw * cols + gap * (cols - 1))) / 2; oy = (H - (ch * rows + gap * (rows - 1))) / 2;
  }
  const cells: Cell[] = [];
  const random = shuffled(cols * rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const k = row * cols + col;
    const order = r.waveOrder === 'together' ? 0 : r.waveOrder === 'rows' ? k : r.waveOrder === 'diagonal' ? row + col : random[k];
    cells.push({ x: Math.round(ox + col * (cw + gap)), y: Math.round(oy + row * (ch + gap)), w: Math.round(cw), h: Math.round(ch), order });
  }
  return { W, H, cells };
}

/** The same "random" order every time, so the preview and the file agree. */
function shuffled(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  let seed = 7;
  for (let i = n - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; const j = Math.floor((seed / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** When each clip of a tile begins. The first clip runs longer by the tile's
 *  wave delay, so the changes travel across the grid. */
export function tileTimes(r: Recipe, cell: Cell, clips: Clip[]) {
  const begins: number[] = [];
  let t = 0;
  clips.forEach((c, i) => { begins.push(t); t += c.length + (i === 0 ? cell.order * r.wave : 0); });
  return { begins, end: t };
}

export function totalLength(r: Recipe) {
  const { cells } = layout(r);
  return Math.max(0, ...r.tiles.map((clips, k) => (cells[k] ? tileTimes(r, cells[k], clips).end : 0)));
}

const EASES: Record<Ease, (p: number) => number> = {
  linear: p => p,
  smooth: p => p * p * (3 - 2 * p),
  out: p => 1 - (1 - p) ** 3,
  snappy: p => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2),
};

/** What a tile shows at time t: one clip, or two during a change. */
export interface TileState { a: { clip: Clip; index: number; at: number }; b?: { clip: Clip; index: number; at: number }; p: number }

export function tileAt(r: Recipe, cell: Cell, clips: Clip[], t: number): TileState | null {
  if (!clips.length) return null;
  const { begins } = tileTimes(r, cell, clips);
  let i = 0;
  while (i + 1 < clips.length && begins[i + 1] <= t) i++;
  const local = (k: number) => clips[k].start + (t - begins[k]);
  const T = r.transition === 'cut' ? 0 : r.transitionLength;
  // The change starts when the next clip begins; the old one keeps playing under it.
  if (i > 0 && T > 0 && t - begins[i] < T) {
    return { a: { clip: clips[i - 1], index: i - 1, at: local(i - 1) }, b: { clip: clips[i], index: i, at: local(i) }, p: EASES[r.ease]((t - begins[i]) / T) };
  }
  return { a: { clip: clips[i], index: i, at: local(i) }, p: 0 };
}

// ── Drawing ──────────────────────────────────────────────────────────────────

export type Frames = (tile: number, index: number, clip: Clip, at: number) => CanvasImageSource | null;

function cover(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const iw = (img as HTMLVideoElement).videoWidth || (img as HTMLCanvasElement).width;
  const ih = (img as HTMLVideoElement).videoHeight || (img as HTMLCanvasElement).height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

export function drawFrame(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, r: Recipe, t: number, frames: Frames) {
  const { W, H, cells } = layout(r);
  ctx.fillStyle = r.background;
  ctx.fillRect(0, 0, W, H);
  cells.forEach((cell, k) => {
    const state = tileAt(r, cell, r.tiles[k] ?? [], t);
    if (!state) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cell.x, cell.y, cell.w, cell.h, r.radius);
    ctx.clip();
    ctx.fillStyle = '#000';
    ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
    const A = frames(k, state.a.index, state.a.clip, state.a.at);
    const B = state.b && frames(k, state.b.index, state.b.clip, state.b.at);
    const { x, y, w, h } = cell, p = state.p;
    if (!state.b) { if (A) cover(ctx, A, x, y, w, h); }
    else if (r.transition === 'slide') {
      if (A) cover(ctx, A, x - p * w, y, w, h);
      if (B) cover(ctx, B, x + (1 - p) * w, y, w, h);
    } else if (r.transition === 'zoom') {
      if (A) cover(ctx, A, x, y, w, h);
      if (B) {
        const s = 1.25 - 0.25 * p;
        ctx.globalAlpha = p;
        cover(ctx, B, x + (w - w * s) / 2, y + (h - h * s) / 2, w * s, h * s);
      }
    } else {
      if (A) cover(ctx, A, x, y, w, h);
      if (B) { ctx.globalAlpha = p; cover(ctx, B, x, y, w, h); }
    }
    ctx.restore();
  });
}

// ── Decoding ─────────────────────────────────────────────────────────────────

/** Frames for the preview and the export: each clip decodes forward, once,
 *  from where it is first needed. */
export function decodedFrames(r: Recipe, sizeOf?: (tile: number) => { w: number; h: number }) {
  const { cells } = layout(r);
  const size = (k: number) => sizeOf?.(k) ?? { w: cells[k].w, h: cells[k].h };
  type Reader = { it: AsyncGenerator<{ canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number }>; current: { canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number } | null; next: { canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number } | null; done: boolean };
  const readers = new Map<string, Promise<Reader>>();
  const open = (k: number, index: number, clip: Clip, at: number) => {
    const key = `${k}:${index}`;
    if (!readers.has(key)) readers.set(key, (async () => {
      const { w, h } = size(k);
      const { track } = await openVideo(clip.video, w);
      const sink = new CanvasSink(track, { width: w, height: h, fit: 'cover' });
      const it = sink.canvases(Math.max(0, at - 0.05)) as Reader['it'];
      const first = await it.next();
      const second = first.done ? null : await it.next();
      return { it, current: first.done ? null : first.value, next: second && !second.done ? second.value : null, done: !second || !!second.done };
    })());
    return readers.get(key)!;
  };
  /** Moves every clip on screen to time t; returns what to draw. */
  const advance = async (t: number) => {
    const shown = new Map<string, CanvasImageSource | null>();
    await Promise.all(cells.map(async (cell, k) => {
      const state = tileAt(r, cell, r.tiles[k] ?? [], t);
      if (!state) return;
      for (const part of [state.a, state.b]) {
        if (!part) continue;
        const reader = await open(k, part.index, part.clip, part.at);
        while (!reader.done && reader.next && reader.next.timestamp <= part.at + 1e-3) {
          reader.current = reader.next;
          const n = await reader.it.next();
          if (n.done) { reader.done = true; reader.next = null; } else reader.next = n.value;
        }
        shown.set(`${k}:${part.index}`, reader.current?.canvas ?? null);
      }
      // Clips that have left the screen stop decoding.
      for (const [key, reader] of readers) {
        const [tile, index] = key.split(':').map(Number);
        if (tile === k && index < state.a.index) { readers.delete(key); reader.then(x => x.it.return(undefined)).catch(() => {}); }
      }
    }));
    return shown;
  };
  const close = () => { for (const r2 of readers.values()) r2.then(x => x.it.return(undefined)).catch(() => {}); readers.clear(); };
  return { advance, close };
}

export const DEFAULT_RECIPE: Omit<Recipe, 'tiles'> = {
  format: '16:9', cols: 3, rows: 3, fit: 'fill', gap: 8, radius: 0, background: '#0d0b1f',
  transition: 'fade', transitionLength: 0.5, ease: 'smooth', wave: 0.12, waveOrder: 'diagonal',
};
