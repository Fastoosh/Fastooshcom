// Removes gallery leftovers: empty entries, the main video repeated, and the
// same link listed twice. Compares exact videos only. Two uploads that merely
// look alike (language versions, alternative takes) are always kept.
import { getBunnyVideoGuid } from './videoProvider';

const mediaKey = (url: string) => getBunnyVideoGuid(url)?.toLowerCase() ?? url.trim();

export function cleanGallery(items: string[] | null | undefined, mainVideoUrl?: string | null): string[] {
  const seen = new Set<string>(mainVideoUrl?.trim() ? [mediaKey(mainVideoUrl)] : []);
  return (items ?? []).filter(url => {
    if (!url?.trim()) return false;
    const key = mediaKey(url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const galleryNeedsCleaning = (items: string[] | null | undefined, mainVideoUrl?: string | null) =>
  cleanGallery(items, mainVideoUrl).length !== (items ?? []).length;
