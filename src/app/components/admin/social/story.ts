// Social videos, step 2: what happens around the grid. An opening on one tile
// full screen that zooms out to the grid, the project name and client, a
// zoom into one tile at the end, an end card, and a loop back to the start.
// The grid itself is drawn by reel.ts; this file draws the whole scene and
// makes the MP4, so the preview and the file are the same pictures.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, getFirstEncodableAudioCodec } from 'mediabunny';
import { decodedFrames, drawFrame, layout, totalLength, type Cell, type Frames, type Recipe } from './reel';
import { holdThumbnails } from './frames';

export type LabelWhen = 'off' | 'start' | 'all';

export interface Story {
  /** Starts on one tile full screen, then zooms out to the grid. Tile -1: the middle one. */
  intro: { on: boolean; tile: number; hold: number; zoom: number };
  /** Project name and client, at the bottom. */
  label: { when: LabelWhen; title: string; client: string };
  /** Zooms into one tile after the last screen. */
  outro: { on: boolean; tile: number; zoom: number };
  card: { on: boolean; big: string; small: string; logo: boolean; length: number };
  /** Colours of the name label and the end card. */
  colours: { bg: string; ink: string; accent: string };
  font: string;
  weight: number;
  /** The last moment fades into the first frame, so the video plays round. */
  loop: boolean;
}

export const DEFAULT_STORY: Story = {
  intro: { on: true, tile: -1, hold: 1, zoom: 1.2 },
  label: { when: 'start', title: '', client: '' },
  outro: { on: false, tile: -1, zoom: 1 },
  card: { on: true, big: 'Work with us', small: 'fastoosh.com', logo: true, length: 2.5 },
  colours: { bg: '#1e1a5a', ink: '#ffffff', accent: '#ffd23f' },
  font: 'Archivo',
  weight: 800,
  loop: false,
};

/** The story of a recipe, with anything missing filled in (older recipes have none). */
export function storyOf(r: Recipe): Story {
  const s = r.story;
  if (!s) return { ...DEFAULT_STORY, intro: { ...DEFAULT_STORY.intro, on: false }, label: { ...DEFAULT_STORY.label, when: 'off' }, card: { ...DEFAULT_STORY.card, on: false } };
  return {
    ...DEFAULT_STORY, ...s,
    intro: { ...DEFAULT_STORY.intro, ...s.intro },
    label: { ...DEFAULT_STORY.label, ...s.label },
    outro: { ...DEFAULT_STORY.outro, ...s.outro },
    card: { ...DEFAULT_STORY.card, ...s.card },
    colours: { ...DEFAULT_STORY.colours, ...s.colours },
  };
}

/** Tile -1 means the middle of the grid; numbers past the grid are pulled back in. */
export function tileIndex(r: Recipe, tile: number) {
  const n = r.cols * r.rows;
  if (tile < 0 || tile >= n) return Math.floor(r.rows / 2) * r.cols + Math.floor(r.cols / 2);
  return tile;
}

const FADE = 0.5;      // grid to end card
const LOOP_FADE = 0.6; // end to first frame

/** When each part happens, in seconds from the start of the video. */
export function timeline(r: Recipe) {
  const s = storyOf(r);
  const grid = totalLength(r);
  const outroEnd = grid + (s.outro.on ? s.outro.zoom : 0);
  const cardStart = s.card.on ? outroEnd : Infinity;
  const total = s.card.on ? outroEnd + s.card.length : outroEnd;
  const introEnd = s.intro.on ? s.intro.hold + s.intro.zoom : 0;
  return { grid, introEnd, outroEnd, cardStart, total, gridUntil: s.card.on ? cardStart + FADE : total };
}

export const sceneLength = (r: Recipe) => timeline(r).total;

// ── Camera ───────────────────────────────────────────────────────────────────

const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const clamp01 = (p: number) => Math.max(0, Math.min(1, p));

/** How much a tile must grow to cover the whole frame. */
const fullScale = (W: number, H: number, c: Cell) => Math.max(W / c.w, H / c.h);

/** Zoom `z` (0: the grid, 1: the tile covers the frame) as a scale about one
 *  fixed point, so the move looks like a real camera push. */
function cameraFor(W: number, H: number, c: Cell, z: number) {
  const s0 = fullScale(W, H, c);
  if (s0 <= 1.001 || z <= 0) return null;
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
  const px = (s0 * cx - W / 2) / (s0 - 1), py = (s0 * cy - H / 2) / (s0 - 1);
  const s = s0 ** z;
  return { s, e: px * (1 - s), f: py * (1 - s) };
}

function zoomAt(r: Recipe, t: number): { tile: number; z: number } | null {
  const s = storyOf(r), tl = timeline(r);
  if (s.intro.on && t < tl.introEnd) {
    const z = t < s.intro.hold ? 1 : 1 - easeInOut(clamp01((t - s.intro.hold) / Math.max(0.01, s.intro.zoom)));
    return { tile: tileIndex(r, s.intro.tile), z };
  }
  if (s.outro.on && t >= tl.grid) return { tile: tileIndex(r, s.outro.tile), z: easeInOut(clamp01((t - tl.grid) / Math.max(0.01, s.outro.zoom))) };
  return null;
}

/** The tiles the camera fills the frame with decode at full size, so they stay sharp. */
export function sizesFor(r: Recipe) {
  const s = storyOf(r);
  const { W, H, cells } = layout(r);
  const big = new Set<number>();
  if (s.intro.on) big.add(tileIndex(r, s.intro.tile));
  if (s.outro.on) big.add(tileIndex(r, s.outro.tile));
  return (k: number) => {
    const c = cells[k];
    if (!big.has(k)) return { w: c.w, h: c.h };
    const sc = Math.min(fullScale(W, H, c), Math.max(W, H) / Math.max(c.w, c.h));
    return { w: Math.round(c.w * sc / 2) * 2, h: Math.round(c.h * sc / 2) * 2 };
  };
}

export const framesFor = (r: Recipe) => decodedFrames(r, sizesFor(r));

// ── Text ─────────────────────────────────────────────────────────────────────

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export const easeOut = (p: number) => 1 - (1 - p) ** 3;

export const fontOf = (s: Pick<Story, 'font'>, weight: number, size: number) => `${weight} ${Math.round(size)}px "${s.font}", "Archivo", sans-serif`;

/** A font size at which `text` fits in `maxWidth`. */
export function fitSize(ctx: Ctx, s: Pick<Story, 'font'>, weight: number, text: string, size: number, maxWidth: number) {
  ctx.font = fontOf(s, weight, size);
  const w = ctx.measureText(text).width;
  return w > maxWidth ? size * (maxWidth / w) : size;
}

/** Project name and client, in a box at the bottom left. */
function drawLabel(ctx: Ctx, r: Recipe, s: Story, t: number) {
  const { title, client } = s.label;
  if (s.label.when === 'off' || (!title.trim() && !client.trim())) return;
  const tl = timeline(r);
  const from = s.intro.on ? Math.max(0.3, s.intro.hold * 0.4) : 0.3;
  const to = s.label.when === 'start' ? Math.min(from + 3.2, tl.grid) : tl.grid;
  const p = Math.min(clamp01((t - from) / 0.45), clamp01((to - t) / 0.35));
  if (p <= 0) return;
  const { W, H } = layout(r);
  const unit = Math.min(W, H);
  const margin = unit * 0.055;
  // Instagram covers the bottom fifth of a vertical video.
  const bottom = r.format === '9:16' ? H * 0.22 : margin;
  const pad = unit * 0.028;
  const maxText = W - margin * 2 - pad * 2;
  const titleSize = title.trim() ? fitSize(ctx, s, s.weight, title, unit * 0.062, maxText) : 0;
  const clientSize = client.trim() ? fitSize(ctx, s, 600, client, unit * 0.026, maxText) : 0;
  ctx.font = fontOf(s, s.weight, titleSize);
  const tw = title.trim() ? ctx.measureText(title).width : 0;
  ctx.font = fontOf(s, 600, clientSize);
  const cw = client.trim() ? ctx.measureText(client).width : 0;
  const gapY = titleSize && clientSize ? clientSize * 0.5 : 0;
  const boxW = Math.max(tw, cw) + pad * 2;
  const boxH = titleSize * 0.95 + clientSize + gapY + pad * 2;
  const e = easeOut(p);
  const x = margin, y = H - bottom - boxH + (1 - e) * unit * 0.03;
  ctx.save();
  ctx.globalAlpha = e;
  ctx.fillStyle = s.colours.bg;
  ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, unit * 0.012); ctx.fill();
  ctx.textBaseline = 'top';
  let ty = y + pad;
  if (clientSize) { ctx.font = fontOf(s, 600, clientSize); ctx.fillStyle = s.colours.accent; ctx.fillText(client, x + pad, ty); ty += clientSize + gapY; }
  if (titleSize) { ctx.font = fontOf(s, s.weight, titleSize); ctx.fillStyle = s.colours.ink; ctx.fillText(title, x + pad, ty - titleSize * 0.04); }
  ctx.restore();
}

/** The end card: logo, a big line and a small line, rising in one after another. */
export function drawCard(ctx: Ctx, size: { W: number; H: number }, s: Story, local: number, logo: CanvasImageSource | null, logoText: string) {
  const { W, H } = size;
  const unit = Math.min(W, H);
  ctx.fillStyle = s.colours.bg;
  ctx.fillRect(0, 0, W, H);
  const rise = (i: number) => easeOut(clamp01((local - 0.1 - i * 0.12) / 0.55));
  const bigSize = s.card.big.trim() ? fitSize(ctx, s, s.weight, s.card.big, unit * 0.11, W * 0.84) : 0;
  const smallSize = s.card.small.trim() ? fitSize(ctx, s, 600, s.card.small, unit * 0.04, W * 0.84) : 0;
  const logoH = s.card.logo ? unit * 0.075 : 0;
  const gap = unit * 0.045;
  const parts = [logoH, bigSize, smallSize].filter(Boolean);
  const height = parts.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
  let y = (H - height) / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = (i: number, h: number, draw: (y: number) => void) => {
    if (!h) return;
    const e = rise(i);
    ctx.save(); ctx.globalAlpha *= e; draw(y + (1 - e) * unit * 0.04); ctx.restore();
    y += h + gap;
  };
  step(0, logoH, yy => {
    const iw = logo ? (logo as HTMLImageElement).naturalWidth || (logo as HTMLCanvasElement).width : 0;
    const ih = logo ? (logo as HTMLImageElement).naturalHeight || (logo as HTMLCanvasElement).height : 0;
    if (logo && iw && ih) {
      const w = Math.min(W * 0.5, (logoH * iw) / ih), h = (w * ih) / iw;
      ctx.drawImage(logo, (W - w) / 2, yy + (logoH - h) / 2, w, h);
    } else {
      ctx.font = fontOf(s, s.weight, logoH * 0.9); ctx.fillStyle = s.colours.ink; ctx.fillText(logoText, W / 2, yy);
    }
  });
  step(1, bigSize, yy => { ctx.font = fontOf(s, s.weight, bigSize); ctx.fillStyle = s.colours.ink; ctx.fillText(s.card.big, W / 2, yy - bigSize * 0.04); });
  step(2, smallSize, yy => { ctx.font = fontOf(s, 600, smallSize); ctx.fillStyle = s.colours.accent; ctx.fillText(s.card.small, W / 2, yy); });
  ctx.textAlign = 'start';
}

// ── The whole scene ──────────────────────────────────────────────────────────

export interface Extras {
  logo?: CanvasImageSource | null;
  logoText?: string;
  /** The video's first frame, for the loop. */
  first?: CanvasImageSource | null;
}

/** True when the grid has to be decoded at time t (not under a full end card). */
export const needsGrid = (r: Recipe, t: number) => t < timeline(r).gridUntil;

export function drawScene(ctx: Ctx, r: Recipe, t: number, frames: Frames, extras: Extras = {}) {
  const s = storyOf(r), tl = timeline(r);
  const { W, H, cells } = layout(r);
  const cardP = s.card.on ? clamp01((t - tl.cardStart) / FADE) : 0;
  if (cardP < 1) {
    ctx.fillStyle = r.background;
    ctx.fillRect(0, 0, W, H);
    const zoom = zoomAt(r, t);
    const cam = zoom && cells[zoom.tile] ? cameraFor(W, H, cells[zoom.tile], zoom.z) : null;
    ctx.save();
    if (cam) ctx.setTransform(cam.s, 0, 0, cam.s, cam.e, cam.f);
    drawFrame(ctx, r, Math.min(t, tl.gridUntil), frames);
    ctx.restore();
    drawLabel(ctx, r, s, t);
  }
  if (cardP > 0) {
    ctx.save(); ctx.globalAlpha = easeOut(cardP);
    drawCard(ctx, { W, H }, s, t - tl.cardStart, extras.logo ?? null, extras.logoText || 'Fastoosh');
    ctx.restore();
  }
  if (s.loop && extras.first) {
    const p = clamp01((t - (tl.total - LOOP_FADE)) / LOOP_FADE);
    if (p > 0) { ctx.save(); ctx.globalAlpha = easeInOut(p); ctx.drawImage(extras.first, 0, 0, W, H); ctx.restore(); }
  }
}

// ── Export ───────────────────────────────────────────────────────────────────

export interface ExportResult { blob: Blob; seconds: number; size: number }

export async function exportMp4(r: Recipe, opts: { fps?: number; extras?: Extras; music?: AudioBuffer | null; onProgress?: (p: number) => void; signal?: AbortSignal } = {}): Promise<ExportResult> {
  const fps = opts.fps ?? 30;
  const began = performance.now();
  const { W, H } = layout(r);
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: fps });
  // Music: AAC, which every network plays.
  const audioCodec = opts.music ? await getFirstEncodableAudioCodec(['aac', 'opus']) : null;
  if (opts.music && !audioCodec) throw new Error('this browser cannot encode audio');
  const audio = audioCodec ? new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  const release = holdThumbnails();
  const frames = framesFor(r);
  const count = Math.max(1, Math.round(sceneLength(r) * fps));
  const extras: Extras = { ...opts.extras };
  try {
    for (let f = 0; f < count; f++) {
      if (opts.signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      const t = f / fps;
      const shown = needsGrid(r, t) ? await frames.advance(t) : new Map<string, CanvasImageSource | null>();
      drawScene(ctx, r, t, (k, index) => shown.get(`${k}:${index}`) ?? null, extras);
      if (f === 0) {
        // Kept for the loop: the end fades into this picture.
        const first = new OffscreenCanvas(W, H);
        first.getContext('2d')!.drawImage(canvas, 0, 0);
        extras.first = first;
      }
      await source.add(t, 1 / fps);
      opts.onProgress?.((f + 1) / count);
    }
    if (audio && opts.music) await audio.add(opts.music);
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally { frames.close(); release(); }
  const buffer = (output.target as BufferTarget).buffer!;
  return { blob: new Blob([buffer], { type: 'video/mp4' }), seconds: (performance.now() - began) / 1000, size: buffer.byteLength };
}
