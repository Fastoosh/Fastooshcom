// The beats of a song, found in the browser: how loud each moment gets
// suddenly (onsets), the tempo that fits them best, then a beat grid that
// follows the song (dynamic programming, as in Ellis 2007). The bass decides
// which beat starts each bar.

export interface Beats {
  bpm: number;
  /** Beat times in seconds. */
  beats: number[];
  /** Index of the first beat that starts a bar (0 to 3). */
  downbeat: number;
  /** How loud the music is from each beat to the next, 0 (quietest) to 1 (loudest), as a rank. */
  energy: number[];
  /** The song's loudness, 20 values a second, for drawing. */
  peaks: number[];
  duration: number;
}

const RATE = 22050, HOP = 256, WIN = 1024;

async function mono(buffer: AudioBuffer, lowpass: boolean) {
  const ctx = new OfflineAudioContext(1, Math.ceil(buffer.duration * RATE), RATE);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  if (lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 150;
    src.connect(f).connect(ctx.destination);
  } else src.connect(ctx.destination);
  src.start();
  return (await ctx.startRendering()).getChannelData(0);
}

function rms(x: Float32Array) {
  const n = Math.max(1, Math.floor((x.length - WIN) / HOP));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * HOP, e = j + WIN; j < e; j++) s += x[j] * x[j];
    out[i] = Math.sqrt(s / WIN);
  }
  return out;
}

/** How much louder each frame gets than the one before, with the local average taken off. */
function onsets(e: Float32Array) {
  const n = e.length, raw = new Float32Array(n);
  for (let i = 1; i < n; i++) raw[i] = Math.max(0, Math.log(1e-4 + e[i]) - Math.log(1e-4 + e[i - 1]));
  const out = new Float32Array(n), half = 20;
  let sum = 0;
  for (let i = 0; i < Math.min(n, half); i++) sum += raw[i];
  for (let i = 0; i < n; i++) {
    if (i + half < n) sum += raw[i + half];
    if (i - half - 1 >= 0) sum -= raw[i - half - 1];
    const count = Math.min(n - 1, i + half) - Math.max(0, i - half) + 1;
    out[i] = Math.max(0, raw[i] - sum / count);
  }
  let sq = 0;
  for (let i = 0; i < n; i++) sq += out[i] * out[i];
  const sd = Math.sqrt(sq / n) || 1;
  for (let i = 0; i < n; i++) out[i] /= sd;
  return out;
}

/** `bpm` forces the tempo (to fix a song read at half or double speed). */
export async function findBeats(buffer: AudioBuffer, opts: { bpm?: number } = {}): Promise<Beats> {
  const [full, low] = await Promise.all([mono(buffer, false), mono(buffer, true)]);
  const eFull = rms(full), eLow = rms(low);
  const oFull = onsets(eFull), oLow = onsets(eLow);
  const n = oFull.length;
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = oFull[i] + 0.8 * oLow[i];
  const fps = RATE / HOP;

  // Tempo: the gap between onsets that repeats best, leaning towards 120 BPM.
  let bestLag = Math.round(fps / 2), bestScore = -Infinity;
  const [lo, hi] = opts.bpm ? [Math.round((fps * 60) / opts.bpm), Math.round((fps * 60) / opts.bpm)] : [Math.round((fps * 60) / 190), Math.round((fps * 60) / 70)];
  for (let lag = lo; lag <= hi; lag++) {
    let s = 0;
    for (let i = lag; i < n; i++) s += o[i] * o[i - lag];
    const bpm = (fps * 60) / lag;
    const w = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
    if (s * w / (n - lag) > bestScore) { bestScore = s * w / (n - lag); bestLag = lag; }
  }
  const period = bestLag;

  // Beats: on strong onsets, about one period apart.
  const score = new Float32Array(n), back = new Int32Array(n).fill(-1);
  const tight = 1500;
  for (let i = 0; i < n; i++) {
    let best = 0, from = -1;
    for (let p = i - Math.round(period * 2); p <= i - Math.round(period / 2); p++) {
      if (p < 0) continue;
      const c = score[p] - tight * Math.log((i - p) / period) ** 2;
      if (from < 0 || c > best) { best = c; from = p; }
    }
    score[i] = o[i] + (from >= 0 ? Math.max(0, best) : 0);
    back[i] = from >= 0 && best > 0 ? from : -1;
  }
  let last = n - 1;
  for (let i = Math.max(0, n - period); i < n; i++) if (score[i] > score[last]) last = i;
  const idx: number[] = [];
  for (let i = last; i >= 0; i = back[i]) idx.push(i);
  idx.reverse();
  // Fill the start of the song back to 0 at the same pace.
  while (idx.length && idx[0] - period >= 0) idx.unshift(idx[0] - period);

  // Most songs keep one tempo: a steady grid then fits better than beats that
  // each follow the nearest onset. Keep it when it lands on the music as well.
  const hit = (x: number) => { const c = Math.round(x); let m = 0; for (let j = c - 1; j <= c + 1; j++) if (j >= 0 && j < n) m = Math.max(m, o[j]); return m; };
  let pos: number[] = [...idx];
  if (idx.length > 16) {
    // The usual gap (a fill can make the beats slip by one), averaged over the gaps near it.
    const gaps = idx.slice(1).map((v, k) => v - idx[k]).sort((x, y) => x - y);
    const mid = gaps[gaps.length >> 1], near = gaps.filter(g => Math.abs(g - mid) <= 1.5);
    const b0 = near.reduce((t, g) => t + g, 0) / near.length;
    const a0 = idx[0];
    const gridOf = (a: number, b: number) => { const g: number[] = []; let x = a - Math.floor(a / b) * b; for (; x < n; x += b) g.push(x); return g; };
    const scoreOf = (g: number[]) => g.reduce((t, x) => t + hit(x), 0) / g.length;
    let best = { a: a0, b: b0, s: -Infinity };
    for (let db = -20; db <= 20; db++) {
      const bb = b0 * (1 + db * 0.0005);
      for (let da = 0; da < b0 * 4; da++) {
        const sc = scoreOf(gridOf(a0 + da * 0.25, bb));
        if (sc > best.s) best = { a: a0 + da * 0.25, b: bb, s: sc };
      }
    }
    const g = gridOf(best.a, best.b), onGrid = idx.filter(v => { const k = Math.round((v - g[0]) / best.b); return Math.abs(g[0] + k * best.b - v) <= 2; }).length / idx.length;
    if (onGrid >= 0.9 || best.s >= 0.95 * scoreOf(idx)) pos = g;
  }
  idx.length = 0;
  for (const x of pos) idx.push(Math.min(n - 1, Math.round(x)));
  // An onset shows in the frame whose window first takes in most of the attack.
  const time = (i: number) => (i * HOP + WIN * 0.82) / RATE;
  const beats = pos.map(time);

  // Bars: the beat in each group of four where the bass hits hardest.
  const sums = [0, 0, 0, 0];
  idx.forEach((i, k) => { let m = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) m = Math.max(m, oLow[j]); sums[k % 4] += m; });
  const downbeat = sums.indexOf(Math.max(...sums));

  // Loudness from each beat to the next, as a rank.
  const loud = idx.map((i, k) => {
    const j = idx[k + 1] ?? Math.min(n, i + period);
    let s = 0; for (let x = i; x < j; x++) s += eFull[x];
    return s / Math.max(1, j - i);
  });
  const sorted = [...loud].sort((a, b) => a - b);
  const energy = loud.map(v => sorted.indexOf(v) / Math.max(1, sorted.length - 1));

  const per = Math.round(fps / 20), peaks: number[] = [];
  let top = 0;
  for (let i = 0; i < eFull.length; i += per) { let m = 0; for (let j = i; j < Math.min(eFull.length, i + per); j++) m = Math.max(m, eFull[j]); peaks.push(m); top = Math.max(top, m); }

  return {
    // Tempo from the beats themselves (finer than the search steps).
    bpm: beats.length > 8 ? Math.round((60 * (beats.length - 1) / (beats[beats.length - 1] - beats[0])) * 10) / 10 : Math.round(((fps * 60) / period) * 10) / 10,
    beats, downbeat, energy,
    peaks: peaks.map(p => Math.round((p / (top || 1)) * 100) / 100),
    duration: buffer.duration,
  };
}

/** The track with a click on every beat (higher on the first beat of a bar),
 *  to hear whether the beats are right. `times` are seconds in the track. */
export function withClicks(track: AudioBuffer, times: { t: number; bar: boolean }[]) {
  const out = new AudioBuffer({ length: track.length, numberOfChannels: track.numberOfChannels, sampleRate: track.sampleRate });
  const rate = track.sampleRate, len = Math.round(rate * 0.03);
  for (let c = 0; c < track.numberOfChannels; c++) {
    const d = out.getChannelData(c);
    d.set(track.getChannelData(c));
    for (const { t, bar } of times) {
      const s0 = Math.round(t * rate), f = bar ? 1760 : 1100;
      for (let i = 0; i < len && s0 + i < d.length; i++) d[s0 + i] += Math.sin((2 * Math.PI * f * i) / rate) * 0.5 * (1 - i / len);
    }
  }
  return out;
}
