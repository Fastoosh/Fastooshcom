// Optional music for a social video: a file from this computer, started at a
// chosen point, faded in and out, and cut to the video's length.

export interface Music {
  name: string;
  buffer: AudioBuffer;
  /** Where in the song the video starts, in seconds. */
  offset: number;
  volume: number; // 0..1
  /** Seconds of fade at the end. */
  fadeOut: number;
  /** The same song on Bunny (songs.ts). */
  guid?: string;
}

export async function readMusic(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try { return await ctx.decodeAudioData(await file.arrayBuffer()); }
  finally { ctx.close().catch(() => {}); }
}

/** The music exactly as long as the video. A song shorter than the video starts again. */
export function musicFor(m: Music, length: number): Promise<AudioBuffer> {
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(length * rate)), rate);
  const src = ctx.createBufferSource();
  src.buffer = m.buffer;
  src.loop = m.buffer.duration < m.offset + length;
  const gain = ctx.createGain();
  const fade = Math.min(m.fadeOut, length / 2);
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(m.volume, Math.min(0.2, length / 4));
  gain.gain.setValueAtTime(m.volume, Math.max(0.2, length - fade));
  gain.gain.linearRampToValueAtTime(0, length);
  src.connect(gain).connect(ctx.destination);
  src.start(0, Math.min(m.offset, Math.max(0, m.buffer.duration - 0.1)));
  return ctx.startRendering();
}

/** Plays a rendered track from time t, for the preview. Returns a stop function. */
export function playFrom(track: AudioBuffer, t: number) {
  const ctx = new AudioContext();
  const src = ctx.createBufferSource();
  src.buffer = track;
  src.connect(ctx.destination);
  src.start(0, Math.min(t, track.duration));
  return () => { try { src.stop(); } catch { /* already stopped */ } ctx.close().catch(() => {}); };
}
