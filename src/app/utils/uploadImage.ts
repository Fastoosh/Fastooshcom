// Saves images as files in site storage. Covers used to be written into the
// project row itself as base64 text, which made the project list several MB.
import { publicAnonKey } from '/utils/supabase/info';
import { API_BASE } from '../components/admin/adminShared';
import { compressImage } from './compressImage';
import { defaultThumbnailGuid, getBunnyThumbnail } from './bunnyStream';

export const isEmbeddedImage = (url: string | null | undefined) => /^data:image\//i.test(url || '');

/** "data:image/jpeg;base64,…" → File, byte for byte. */
export function dataUrlToFile(dataUrl: string, name = 'cover'): File {
  const m = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is);
  if (!m) throw new Error('This image is not in a format that can be moved.');
  const raw = atob(m[2]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const type = m[1].toLowerCase();
  return new File([bytes], `${name}.${type.slice(6).replace('jpeg', 'jpg')}`, { type });
}

/** Load an image's bytes. The browser goes first: Bunny only answers requests
 *  coming from our site, so our server can't fetch it. Hosts that refuse the
 *  browser (YouTube, Vimeo) go through the server instead. */
export async function fetchImageBlob(url: string): Promise<Blob> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) return await res.blob();
    const guid = defaultThumbnailGuid(url);
    const real = guid ? await getBunnyThumbnail(guid) : null;
    if (real && real !== url.split('?')[0]) {
      const custom = await fetch(real, { cache: 'no-store' });
      if (custom.ok) return await custom.blob();
    }
  } catch { /* blocked by the other site: use the server */ }
  const res = await fetch(`${API_BASE}/admin/proxy-image?url=${encodeURIComponent(url)}`, {
    headers: { Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': localStorage.getItem('admin_token') ?? '' },
  });
  if (!res.ok) throw new Error('The image could not be loaded.');
  return res.blob();
}

/** Upload as is; returns the permanent public URL. */
export async function uploadImageFile(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': localStorage.getItem('admin_token') ?? '' },
    body: form,
  });
  if (res.status === 401) throw new Error('Your session expired. Log in again, then retry.');
  const data = await res.json().catch(() => null);
  if (!data?.success || !data.data?.url) throw new Error(data?.error || `Image upload failed (${res.status}).`);
  return data.data.url;
}

/** Project covers stay JPEG: they double as link previews, where WebP support is patchy. */
export async function uploadCover(file: File): Promise<string> {
  return uploadImageFile((await compressImage(file, { maxSize: 1920, format: 'jpeg' })).file);
}
