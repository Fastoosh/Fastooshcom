// Length and shape of a Bunny video, read from its public HLS playlist (about
// 1 KB each). Needs no API key, so public pages can use it.
import { BUNNY_CDN_HOSTNAME, BUNNY_LIBRARY_ID } from './videoProvider';

export interface StreamShape { width: number; height: number; variant: string | null }

const shapes = new Map<string, Promise<StreamShape | null>>();
const lengths = new Map<string, Promise<number | null>>();
const base = (guid: string) => `https://${BUNNY_CDN_HOSTNAME}/${guid}`;

async function getText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export function getStreamShape(guid: string): Promise<StreamShape | null> {
  let p = shapes.get(guid);
  if (!p) {
    p = getText(`${base(guid)}/playlist.m3u8`).then(text => {
      const size = [...text.matchAll(/RESOLUTION=(\d+)x(\d+)/g)].pop();
      const variant = text.split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#')) ?? null;
      return size ? { width: Number(size[1]), height: Number(size[2]), variant } : null;
    }).catch(() => null);
    shapes.set(guid, p);
  }
  return p;
}

/** Seconds, or null when unknown. */
export function getStreamLength(guid: string): Promise<number | null> {
  let p = lengths.get(guid);
  if (!p) {
    p = getStreamShape(guid).then(async shape => {
      if (!shape?.variant) return null;
      const text = await getText(`${base(guid)}/${shape.variant}`);
      const total = [...text.matchAll(/#EXTINF:([\d.]+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
      return total || null;
    }).catch(() => null);
    lengths.set(guid, p);
  }
  return p;
}

const thumbnails = new Map<string, Promise<string | null>>();
/** The thumbnail's real address. Bunny renames the file when a custom thumbnail
 *  is chosen, and then `thumbnail.jpg` no longer exists. */
export function getBunnyThumbnail(guid: string): Promise<string | null> {
  let p = thumbnails.get(guid);
  if (!p) {
    const video = `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${guid}`;
    p = getText(`https://video.bunnycdn.com/OEmbed?url=${encodeURIComponent(video)}`)
      .then(text => JSON.parse(text).thumbnail_url || null)
      .catch(() => { thumbnails.delete(guid); return null; });
    thumbnails.set(guid, p);
  }
  return p;
}

export const defaultThumbnailGuid = (url: string) => url.match(/b-cdn\.net\/([0-9a-f-]{36})\/thumbnail\.jpg/i)?.[1] ?? null;

/** For an <img>'s onError: look up the real thumbnail, or call `giveUp`. */
export async function retryBunnyThumbnail(img: HTMLImageElement, giveUp?: (img: HTMLImageElement) => void) {
  const failed = img.src;
  const guid = defaultThumbnailGuid(failed);
  const real = guid ? await getBunnyThumbnail(guid) : null;
  if (img.src !== failed) return; // shows something else by now
  if (real && real !== failed.split('?')[0]) img.src = real;
  else giveUp?.(img);
}

export const previewClipUrl = (guid: string, height: 360 | 480) => `${base(guid)}/play_${height}p.mp4`;
