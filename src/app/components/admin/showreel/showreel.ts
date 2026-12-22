// Showreel: the best shots of chosen films, one after another, each cut on a
// beat of the music. Shots come from the same quick look at the films as the
// social videos (reel.ts: movement, black or blank frames, tiny pictures).
import { AudioBufferSource, BufferTarget, CanvasSink, CanvasSource, EncodedPacketSink, Mp4OutputFormat, Output, QUALITY_HIGH, getFirstEncodableAudioCodec } from 'mediabunny';
import { FORMATS, alike, openVideo, type Analysis, type Format } from '../social/reel';
import { isBlocked, isFavourite } from '../social/shotPrefs';
import { holdThumbnails } from '../social/frames';
import { drawCard, easeOut, fitSize, fontOf, type Ctx, type Story } from '../social/story';

// ── Shots ────────────────────────────────────────────────────────────────────

/** One shot of a film: from one cut of the editor to the next. */
export interface Shot { video: string; start: number; end: number; score: number }

const printAt = (a: Analysis, t: number) => a.prints[Math.max(0, Math.min(a.prints.length - 1, Math.floor(t / a.step)))];
const change = (p: Uint8Array, q: Uint8Array) => { let d = 0; for (let i = 0; i < p.length; i++) d += Math.abs(p[i] - q[i]); return d / p.length; };
const detail = (p: Uint8Array) => { let s = 0, s2 = 0; for (const v of p) { s += v; s2 += v * v; } const m = s / p.length; return Math.sqrt(Math.max(0, s2 / p.length - m * m)); };

/** The shots of a film, each with a score: movement and detail, nothing black,
 *  blank or held, and not the logo at the start or the end card. */
export function shotsOf(a: Analysis): Shot[] {
  const cuts = [0];
  for (let i = 1; i < a.prints.length; i++) if (change(a.prints[i], a.prints[i - 1]) > 24) cuts.push(i);
  cuts.push(a.prints.length);
  const out: Shot[] = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const i0 = cuts[k], i1 = cuts[k + 1];
    const start = i0 * a.step + (k ? 0.15 : 0), end = Math.min(a.duration, i1 * a.step - 0.1);
    if (end - start < 0.6) continue;
    let m = 0, still = 0, bad = 0, det = 0;
    for (let i = i0; i < i1; i++) {
      m += Math.min(a.motion[i] ?? 0, 0.2);
      if ((a.motion[i] ?? 0) < 0.002) still++;
      if (!a.usable[i]) bad++;
      det += detail(a.prints[i]);
    }
    const n = i1 - i0;
    if (bad / n > 0.2) continue;
    const late = end > a.duration - Math.min(3, a.duration * 0.08);
    const early = start < Math.min(1, a.duration * 0.03);
    if (isBlocked(a.video, start, end)) continue;
    const score = (isFavourite(a.video, start, end) ? 1 : 0) + (m / n) * 4 + Math.min(1, det / n / 60) * 0.5 - (still / n) * 0.15 - (late ? 0.25 : 0) - (early ? 0.1 : 0) + Math.min(end - start, 4) * 0.01;
    out.push({ video: a.video, start: round(start), end: round(end), score });
  }
  return out;
}

/** Every shot of every film, best first, with no two showing the same picture
 *  (other language versions, a shot used in two films). */
export function rankShots(analyses: Analysis[]): Shot[] {
  const byVideo = new Map(analyses.map(a => [a.video, a]));
  const all = analyses.flatMap(shotsOf).sort((x, y) => y.score - x.score);
  const kept: Shot[] = [], prints: Uint8Array[] = [];
  for (const s of all) {
    const a = byVideo.get(s.video)!;
    const p = printAt(a, (s.start + s.end) / 2);
    if (prints.some(q => alike(p, q))) continue;
    kept.push(s); prints.push(p);
  }
  return kept;
}

/** Where to start in a shot for `length` seconds: the part that moves most. */
export function bestStart(a: Analysis | undefined, s: Shot, length: number) {
  if (!a || s.end - s.start <= length) return s.start;
  let best = s.start, top = -1;
  for (let t = s.start; t + length <= s.end + 1e-6; t += a.step) {
    let m = 0;
    for (let i = Math.floor(t / a.step); i < Math.floor((t + length) / a.step); i++) m += a.motion[i] ?? 0;
    if (m > top) { top = m; best = t; }
  }
  return round(best);
}

const round = (n: number) => Math.round(n * 100) / 100;

// ── The reel ─────────────────────────────────────────────────────────────────

/** One cut: a moment of a film, as long as a number of beats. */
export interface Cut { video: string; start: number; beats: number; /** 0 left … 1 right, when the format crops the film. */ focus?: number }
export type Pace = '1' | '2' | '4' | 'music';

export interface SongInfo {
  name: string; duration: number; bpm: number; beats: number[]; downbeat: number; energy: number[]; peaks: number[];
  /** Where the reel starts in the song (a bar), volume and fade at the end. */
  offset: number; volume: number; fadeOut: number;
  /** The same song on Bunny (social/songs.ts). */
  guid?: string;
}

export interface Reel {
  format: Format;
  films: string[];
  cuts: Cut[];
  pace: Pace;
  /** Seconds the reel should last, end card included. */
  length: number;
  /** The cuts end with a 4-bar phrase of the song and the end card lasts whole bars. */
  phrase?: boolean;
  punch: boolean;
  flash: boolean;
  title: { on: boolean; text: string };
  story: Pick<Story, 'card' | 'colours' | 'font' | 'weight'>;
  song?: SongInfo;
}

/** The beat grid from the start of the reel: 0, then every beat after it.
 *  Past the end of the song it goes on at the same tempo. */
export function grid(r: Reel, need = 0) {
  const s = r.song;
  const period = s ? 60 / s.bpm : 0.5;
  const rel: number[] = [];
  const abs: number[] = [];
  if (s) s.beats.forEach((b, j) => { if (b - s.offset > -0.05) { rel.push(Math.max(0, b - s.offset)); abs.push(j); } });
  if (!rel.length || rel[0] > 0.05) { rel.unshift(0); abs.unshift(-1); }
  while (rel.length < need + 2 || rel[rel.length - 1] < (r.length || 0) + period * 8) {
    rel.push(rel[rel.length - 1] + period); abs.push(abs[abs.length - 1] + 1);
  }
  return { times: rel, abs, period };
}

/** True when grid beat k starts a bar. */
const onBar = (r: Reel, abs: number) => !!r.song && abs >= 0 && (abs - r.song.downbeat) % 4 === 0;

/** When each cut plays. */
export function cutTimes(r: Reel) {
  const need = r.cuts.reduce((n, c) => n + c.beats, 0);
  const g = grid(r, need);
  let k = 0;
  return {
    g,
    cuts: r.cuts.map(c => {
      const from = g.times[k], to = g.times[k + c.beats];
      const bar = onBar(r, g.abs[k]);
      k += c.beats;
      return { from, to, bar };
    }),
  };
}

/** The end card: its own length, or whole bars when the reel ends on a phrase. */
export function cardLength(r: Reel) {
  if (!r.story.card.on) return 0;
  if (!r.phrase || !r.song) return r.story.card.length;
  const k = r.cuts.reduce((n, c) => n + c.beats, 0);
  const g = grid(r, k + 32);
  const beats = Math.max(4, Math.round(r.story.card.length / g.period / 4) * 4);
  return g.times[k + beats] - g.times[k];
}

export function reelLength(r: Reel) {
  const { cuts } = cutTimes(r);
  const end = cuts.length ? cuts[cuts.length - 1].to : 0;
  return end + cardLength(r);
}

/** Where the cuts end when the reel ends on a phrase: a whole number of
 *  4-bar phrases from the start (grid beats), as near the length as can be. */
function phraseEnd(r: Reel, period: number) {
  if (!r.phrase || !r.song) return null;
  const card = r.story.card.on ? Math.max(4, Math.round(r.story.card.length / period / 4) * 4) * period : 0;
  return Math.max(1, Math.round((r.length - card) / (16 * period))) * 16;
}

/** Beats per cut at grid beat k: steady, or following the music. Following
 *  the music, each 4-bar phrase opens on a longer shot, the last bar before the
 *  next phrase cuts on every beat, loud parts cut every 1–2 beats and quiet
 *  bars hold a whole bar. */
function beatsAt(r: Reel, g: ReturnType<typeof grid>, k: number) {
  if (r.pace !== 'music') return Number(r.pace);
  const s = r.song;
  if (!s) return 2;
  let sum = 0, n = 0;
  for (let j = 0; j < 4; j++) { const a2 = g.abs[k + j]; if (a2 >= 0 && a2 < s.energy.length) { sum += s.energy[a2]; n++; } }
  const level = n ? sum / n : 0.5;
  const abs = g.abs[k];
  if (abs < 0) return 2;
  const inBar = (((abs - s.downbeat) % 4) + 4) % 4;
  const bar = Math.floor((abs - s.downbeat) / 4);
  const phraseBar = ((bar % 4) + 4) % 4;
  if (level < 0.35) return inBar === 0 ? 4 : 4 - inBar;
  if (phraseBar === 3) return 1;
  if (phraseBar === 0 && inBar === 0) return level > 0.8 ? 2 : 4;
  if (level > 0.75) return inBar % 2 === 0 ? 1 : 2;
  return 2;
}

/** Fills the reel to its length: the cuts already there first (in their order,
 *  with their own moments), then the best shots not used yet. */
export function fill(r: Reel, ranked: Shot[], analyses: Map<string, Analysis>, keep: Cut[] = r.cuts): Cut[] {
  const g = grid(r, 400);
  const card = r.story.card.on ? r.story.card.length : 0;
  const target = Math.max(g.period * 2, r.length - card);
  const used = new Set(keep.map(c => `${c.video}@${Math.round(c.start)}`));
  const pool = ranked.filter(s => !used.has(`${s.video}@${Math.round(s.start)}`));
  const out: Cut[] = [];
  // No film more than its share (x1.5), so more projects show; lifted when nothing else is left.
  const films = new Set(ranked.map(s2 => s2.video)).size || 1;
  const perFilm = Math.max(2, Math.ceil((target / (g.period * 2) / films) * 1.5));
  const count = new Map<string, number>();
  keep.forEach(c => count.set(c.video, (count.get(c.video) ?? 0) + 1));
  const end = phraseEnd(r, g.period);
  let k = 0;
  while (end !== null ? k < end : g.times[k] < target - g.period * 0.5 && out.length < 400) {
    let beats = beatsAt(r, g, k);
    // Don't run past the length: shorten the last cut.
    if (end !== null) beats = Math.min(beats, end - k);
    else while (beats > 1 && g.times[k + beats] > target + g.period * 0.5) beats--;
    const d = g.times[k + beats] - g.times[k];
    const kept = keep[out.length];
    if (kept) out.push({ ...kept, beats });
    else {
      const prev = out[out.length - 1]?.video;
      const fits = (s: Shot) => s.end - s.start >= d * 0.9;
      const room = (s: Shot) => (count.get(s.video) ?? 0) < perFilm;
      const i = [
        pool.findIndex(s => fits(s) && s.video !== prev && room(s)),
        pool.findIndex(s => s.video !== prev && room(s)),
        pool.findIndex(s => fits(s) && s.video !== prev),
        pool.findIndex(fits),
        0,
      ].find(x => x >= 0 && x < pool.length);
      if (i === undefined) break;
      const s = pool.splice(i, 1)[0];
      count.set(s.video, (count.get(s.video) ?? 0) + 1);
      out.push({ video: s.video, start: bestStart(analyses.get(s.video), s, d), beats });
    }
    k += beats;
  }
  return out;
}

// ── Drawing ──────────────────────────────────────────────────────────────────

export interface ReelExtras { logo?: CanvasImageSource | null; logoText?: string }

function cover(ctx: Ctx, img: CanvasImageSource, W: number, H: number, focus: number, zoom: number) {
  const iw = (img as HTMLCanvasElement).width, ih = (img as HTMLCanvasElement).height;
  if (!iw || !ih) return;
  const s = Math.max(W / iw, H / ih) * zoom, sw = W / s, sh = H / s;
  ctx.drawImage(img, (iw - sw) * focus, (ih - sh) / 2, sw, sh, 0, 0, W, H);
}

export function drawReel(ctx: Ctx, r: Reel, t: number, frame: (i: number) => CanvasImageSource | null, extras: ReelExtras = {}) {
  const { w: W, h: H } = FORMATS[r.format];
  const { cuts, g } = cutTimes(r);
  const end = cuts.length ? cuts[cuts.length - 1].to : 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const cardP = r.story.card.on ? Math.max(0, Math.min(1, (t - end) / 0.3)) : 0;
  if (cardP < 1) {
    let i = cuts.findIndex(c => t < c.to);
    if (i < 0) i = cuts.length - 1;
    const c = cuts[i], img = i >= 0 ? frame(i) : null;
    if (c && img) {
      const since = t - c.from;
      const zoom = r.punch && since < 0.35 ? 1 + 0.07 * (1 - easeOut(since / 0.35)) : 1;
      cover(ctx, img, W, H, r.cuts[i].focus ?? 0.5, zoom);
      if (r.flash && c.bar && i > 0 && since < 0.14) { ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - since / 0.14)})`; ctx.fillRect(0, 0, W, H); }
    }
    // Opening words, over the first bar.
    if (r.title.on && r.title.text.trim()) {
      const until = g.times[Math.min(g.times.length - 1, 4)] || 2;
      const p = Math.min(Math.max(0, t / 0.3), Math.max(0, (until - t) / 0.3), 1);
      if (p > 0) {
        const unit = Math.min(W, H);
        const size = fitSize(ctx, r.story, r.story.weight, r.title.text, unit * 0.13, W * 0.86);
        ctx.save();
        ctx.globalAlpha = easeOut(p);
        ctx.font = fontOf(r.story, r.story.weight, size);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = unit * 0.04;
        ctx.fillStyle = r.story.colours.ink;
        ctx.fillText(r.title.text, W / 2, H / 2 + (1 - easeOut(p)) * unit * 0.02);
        ctx.restore();
      }
    }
  }
  if (cardP > 0) {
    ctx.save(); ctx.globalAlpha = easeOut(cardP);
    drawCard(ctx, { W, H }, { ...r.story, label: { when: 'off', title: '', client: '' } } as unknown as Story, t - end, extras.logo ?? null, extras.logoText || 'Fastoosh');
    ctx.restore();
  }
}

// ── Decoding ─────────────────────────────────────────────────────────────────

type Frame = { canvas: HTMLCanvasElement | OffscreenCanvas; timestamp: number };
type Reader = { it: AsyncGenerator<Frame>; current: Frame | null; next: Frame | null; done: boolean };

/** Frames of each cut, decoded forward once; the next cut opens a little early.
 *  Downloading the films is what takes the time, not decoding. So the films
 *  are read in small blocks (openVideo `short`), the bytes of the next `ahead`
 *  cuts are downloaded early (no decoder for them yet), and only the current
 *  cut and the next one decode. */
export function reelFrames(r: Reel, width = 1920, ahead = 3) {
  const { cuts } = cutTimes(r);
  const readers = new Map<number, Promise<Reader>>();
  const warmed = new Map<number, Promise<void>>();
  // Downloads go two at a time in time order: started all together they share
  // the bandwidth and the next cut arrives last.
  let lanes = 0;
  const queue: (() => void)[] = [];
  const lane = () => new Promise<void>(go => { if (lanes < 2) { lanes++; go(); } else queue.push(go); });
  const free = () => { const go = queue.shift(); if (go) go(); else lanes--; };
  const warm = (i: number) => {
    if (!warmed.has(i)) warmed.set(i, (async () => {
      await lane();
      try {
      const { track } = await openVideo(r.cuts[i].video, width, true);
      const sink = new EncodedPacketSink(track);
      const start = Math.max(0, r.cuts[i].start - 0.05);
      const length = cuts[i].to - cuts[i].from + (i === cuts.length - 1 ? 0.5 : 0.1);
      const first = await sink.getKeyPacket(start), last = await sink.getPacket(start + length);
      if (!first) return;
      for await (const _ of sink.packets(first, last ?? undefined)) { /* only fills the download cache */ }
      } finally { free(); }
    })().catch(() => {}));
    return warmed.get(i)!;
  };
  const open = (i: number) => {
    if (!readers.has(i)) readers.set(i, (async () => {
      await warm(i);
      const { track } = await openVideo(r.cuts[i].video, width, true);
      const it = new CanvasSink(track, { poolSize: 4, ...(width < 1920 ? { width: Math.round(width / 2) * 2, height: Math.round((width * 9) / 32) * 2, fit: 'cover' as const } : {}) }).canvases(Math.max(0, r.cuts[i].start - 0.05)) as AsyncGenerator<Frame>;
      const first = await it.next();
      const second = first.done ? null : await it.next();
      return { it, current: first.done ? null : first.value, next: second && !second.done ? second.value : null, done: !second || !!second.done };
    })());
    return readers.get(i)!;
  };
  const advance = async (t: number) => {
    let i = cuts.findIndex(c => t < c.to);
    // The last shot plays on under the end card while it fades in.
    if (i < 0 && cuts.length && t < cuts[cuts.length - 1].to + 0.4) i = cuts.length - 1;
    if (i < 0) return { i: -1, img: null };
    for (const [j, rd] of readers) if (j < i) { readers.delete(j); rd.then(x => x.it.return(undefined)).catch(() => {}); }
    // Download ahead; decode only the next cut (short cuts would not have time to seek).
    for (let j = i + 1; j <= i + ahead && j < cuts.length; j++) warm(j);
    if (i + 1 < cuts.length && cuts[i + 1].from - t < 2.5) open(i + 1).catch(() => {});
    const reader = await open(i).catch(() => null);
    if (!reader) return { i, img: null };
    const at = r.cuts[i].start + (t - cuts[i].from);
    while (!reader.done && reader.next && reader.next.timestamp <= at + 1e-3) {
      reader.current = reader.next;
      const n = await reader.it.next();
      if (n.done) { reader.done = true; reader.next = null; } else reader.next = n.value;
    }
    return { i, img: reader.current?.canvas ?? null };
  };
  const close = () => { for (const rd of readers.values()) rd.then(x => x.it.return(undefined)).catch(() => {}); readers.clear(); };
  return { advance, close };
}

// ── Export ───────────────────────────────────────────────────────────────────

export async function exportReel(r: Reel, opts: { extras?: ReelExtras; music?: AudioBuffer | null; onProgress?: (p: number) => void; signal?: AbortSignal; fps?: number } = {}) {
  const fps = opts.fps ?? 30;
  const began = performance.now();
  const { w: W, h: H } = FORMATS[r.format];
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: fps });
  const audioCodec = opts.music ? await getFirstEncodableAudioCodec(['aac', 'opus']) : null;
  if (opts.music && !audioCodec) throw new Error('this browser cannot encode audio');
  const audio = audioCodec ? new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  const release = holdThumbnails();
  const frames = reelFrames(r, 1920, 8);
  const count = Math.max(1, Math.round(reelLength(r) * fps));
  try {
    for (let f = 0; f < count; f++) {
      if (opts.signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      const t = f / fps;
      const shown = await frames.advance(t);
      drawReel(ctx, r, t, i => (i === shown.i ? shown.img : null), opts.extras);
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
