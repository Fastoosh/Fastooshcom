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

export async function findBeats(buffer: AudioBuffer): Promise<Beats> {
  const [full, low] = await Promise.all([mono(buffer, false), mono(buffer, true)]);
  const eFull = rms(full), eLow = rms(low);
  const oFull = onsets(eFull), oLow = onsets(eLow);
  const n = oFull.length;
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = oFull[i] + 0.8 * oLow[i];
  const fps = RATE / HOP;

  // Tempo: the gap between onsets that repeats best, leaning towards 120 BPM.
  let bestLag = Math.round(fps / 2), bestScore = -Infinity;
  for (let lag = Math.round((fps * 60) / 190); lag <= Math.round((fps * 60) / 70); lag++) {
    let s = 0;
    for (let i = lag; i < n; i++) s += o[i] * o[i - lag];
    const bpm = (fps * 60) / lag;
    const w = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
    if (s * w / (n - lag) > bestScore) { bestScore = s * w / (n - lag); bestLag = lag; }
  }
  const period = bestLag;

  // Beats: on strong onsets, about one period apart.
  const score = new Float32Array(n), back = new Int32Array(n).fill(-1);
  const tight = 100;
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
  // An onset shows in the frame whose window first takes in most of the attack.
  const time = (i: number) => (i * HOP + WIN * 0.82) / RATE;
  const beats = idx.map(time);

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
