// Songs kept on Bunny, for Social video and Showreel. Bunny Stream takes
// videos, so a song goes up as a small video: a still black picture with the
// song as its sound. It comes back from Bunny's original file (not re-encoded).
// The list of songs, with their beats, is kept on the server.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_LOW, QUALITY_VERY_HIGH } from 'mediabunny';
import { BUNNY_CDN_HOSTNAME } from '../../../utils/videoProvider';
import { loadRecord, saveRecord, uploadToBunny } from './socialStore';
import { readMusic } from './music';

/** The beats of a song (see showreel/beats.ts), kept with it so they are found once. */
export interface SongBeats { bpm: number; beats: number[]; downbeat: number; energy: number[]; peaks: number[] }
export interface SavedSong { guid: string; name: string; duration: number; at: string; beats?: SongBeats }

const RECORD = '__songs';

export async function listSongs(): Promise<SavedSong[]> {
  return (await loadRecord<{ songs: SavedSong[] }>(RECORD))?.setup?.songs ?? [];
}

async function writeList(f: (list: SavedSong[]) => SavedSong[]) {
  const list = f(await listSongs().catch(() => []));
  await saveRecord(RECORD, { setup: { songs: list } });
  return list;
}

export const rememberBeats = (guid: string, beats: SongBeats) =>
  writeList(list => list.map(s => (s.guid === guid ? { ...s, beats } : s)));

export const forgetSong = (guid: string) => writeList(list => list.filter(s => s.guid !== guid));

/** The song as an MP4 file: AAC sound, and a 64 px black picture once a second. */
async function asVideo(buffer: AudioBuffer) {
  const canvas = new OffscreenCanvas(64, 64);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 64);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const picture = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_LOW });
  const sound = new AudioBufferSource({ codec: 'aac', bitrate: QUALITY_VERY_HIGH });
  output.addVideoTrack(picture, { frameRate: 1 });
  output.addAudioTrack(sound);
  await output.start();
  for (let t = 0; t < buffer.duration; t += 1) await picture.add(t, Math.min(1, buffer.duration - t));
  await sound.add(buffer);
  await output.finalize();
  return new Blob([(output.target as BufferTarget).buffer!], { type: 'video/mp4' });
}

/** Uploads a song to Bunny and adds it to the list. */
export async function saveSong(buffer: AudioBuffer, name: string, beats: SongBeats | undefined, onStep: (step: 'upload' | 'encode', pct: number) => void) {
  const blob = await asVideo(buffer);
  const { guid } = await uploadToBunny(blob, `Music · ${name}`, onStep);
  const song: SavedSong = { guid, name, duration: buffer.duration, at: new Date().toISOString(), beats };
  await writeList(list => [song, ...list.filter(s => s.guid !== guid)]);
  return song;
}

const cache = new Map<string, Promise<AudioBuffer>>();
/** The song back from Bunny, ready to play. */
export function fetchSong(guid: string): Promise<AudioBuffer> {
  if (!cache.has(guid)) {
    cache.set(guid, (async () => {
      for (const path of ['original', 'play_720p.mp4', 'play_480p.mp4', 'play_360p.mp4']) {
        const res = await fetch(`https://${BUNNY_CDN_HOSTNAME}/${guid}/${path}`).catch(() => null);
        if (!res?.ok) continue;
        try { return await readMusic(new File([await res.blob()], 'song.mp4')); } catch { /* try the next file */ }
      }
      throw new Error('The song could not be read from Bunny.');
    })().catch(e => { cache.delete(guid); throw e; }));
  }
  return cache.get(guid)!;
}
