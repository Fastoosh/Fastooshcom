// Small pictures of films and moments, for the timeline and the film picker.
import { useEffect, useState } from 'react';
import { CanvasSink } from 'mediabunny';
import { BUNNY_CDN_HOSTNAME, getBunnyVideoGuid } from '../../../utils/videoProvider';
import { openVideo, type Clip } from './reel';

export const thumbOf = (video: string) => `https://${BUNNY_CDN_HOSTNAME}/${getBunnyVideoGuid(video)}/thumbnail.jpg`;

/** A small picture of the middle of a moment. */
const frameCache = new Map<string, Promise<string>>();
export function useMomentFrame(clip: Clip | undefined) {
  const [src, setSrc] = useState<string>();
  const key = clip ? `${clip.video}@${Math.round((clip.start + clip.length / 2) * 4) / 4}` : '';
  useEffect(() => {
    if (!clip) return;
    let live = true;
    if (!frameCache.has(key)) {
      frameCache.set(key, (async () => {
        const { track } = await openVideo(clip.video, 320);
        const c = await new CanvasSink(track, { width: 160, height: 90, fit: 'cover' }).getCanvas(clip.start + clip.length / 2);
        return c ? (c.canvas as HTMLCanvasElement).toDataURL('image/jpeg', 0.7) : thumbOf(clip.video);
      })().catch(() => thumbOf(clip.video)));
    }
    frameCache.get(key)!.then(s => { if (live) setSrc(s); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return src;
}

/** A small picture of a film: at `at` seconds, or a third of the way in
 *  (Bunny's own thumbnail is often the black first frame). */
export function useFilmFrame(video: string, at?: number) {
  const [time, setTime] = useState<number | undefined>(at);
  useEffect(() => {
    if (at !== undefined) { setTime(at); return; }
    let live = true;
    openVideo(video, 320).then(x => { if (live) setTime(x.duration * 0.35); }).catch(() => {});
    return () => { live = false; };
  }, [video, at]);
  return useMomentFrame(time === undefined ? undefined : { video, start: time, length: 0 });
}
