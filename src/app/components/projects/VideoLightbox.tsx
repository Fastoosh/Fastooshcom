// Full-size player opened from a project tile: plays with sound, steps through
// the current list, and links to the project page and the contact page.
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { publicAnonKey } from '/utils/supabase/info';
import { API_BASE } from '../../utils/api';
import { trackableKind, useVideoWatchTracking } from '../../hooks/useVideoWatchTracking';
import { detectVideoProvider, getBunnyEmbedUrl, getBunnyVideoGuid, getVimeoId, getYouTubeId } from '../../utils/videoProvider';
import { getStreamShape } from '../../utils/bunnyStream';

export interface LightboxItem {
  url: string;
  projectId: string;
  /** True for a project's main video; gallery videos are counted separately. */
  isMain: boolean;
  title: string;
  credit: string | null;
  /** Empty for gallery videos: the description is about the main video. */
  sentence: string;
  href: string;
}

function playerUrl(url: string): string {
  switch (detectVideoProvider(url)) {
    case 'bunny': return `${getBunnyEmbedUrl(url)}?autoplay=true&muted=false&loop=false&preload=true&responsive=true`;
    case 'vimeo': return `https://player.vimeo.com/video/${getVimeoId(url)}?autoplay=1`;
    case 'youtube': return `https://www.youtube.com/embed/${getYouTubeId(url)}?autoplay=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;
    default: return url;
  }
}

function report(item: LightboxItem, body: Record<string, unknown>, isPlay: boolean) {
  const path = item.isMain ? 'video-view' : 'gallery-play';
  const payload = item.isMain ? { addView: isPlay, ...body } : { url: item.url, addPlay: isPlay, ...body };
  fetch(`${API_BASE}/projects/${item.projectId}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${publicAnonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => { /* stats only */ });
}

function Player({ item }: { item: LightboxItem }) {
  const frame = useRef<HTMLIFrameElement & HTMLVideoElement>(null);
  const direct = detectVideoProvider(item.url) === 'direct';
  const [ratio, setRatio] = useState(16 / 9);
  useEffect(() => {
    const guid = getBunnyVideoGuid(item.url);
    let live = true;
    if (guid) getStreamShape(guid).then(s => { if (live && s) setRatio(s.width / s.height); });
    return () => { live = false; };
  }, [item.url]);
  useVideoWatchTracking({
    elementRef: frame,
    kind: trackableKind(item.url),
    enabled: true,
    bindKey: item.url,
    onView: () => report(item, { watchSeconds: 0 }, true),
    onWatch: (watchSeconds, engaged) => report(item, { watchSeconds, engaged }, false),
  });
  const cls = 'w-full h-full rounded-xl bg-black border-0';
  return (
    <div className="mx-auto max-w-full" style={{ aspectRatio: ratio, width: `min(100%, calc(68dvh * ${ratio}))` }}>
      {direct
        ? <video ref={frame} src={item.url} controls autoPlay playsInline className={cls} />
        : <iframe ref={frame} src={playerUrl(item.url)} title={item.title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen className={cls} />}
    </div>
  );
}

export function VideoLightbox({ items, index, onIndex, onClose }: {
  items: LightboxItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const item = items[index];
  // There is no Dialog.Trigger, so remember which tile to give focus back to.
  const opener = useRef(document.activeElement as HTMLElement | null);
  const rtl = i18n.language === 'ar';
  const step = (d: number) => onIndex((index + d + items.length) % items.length);
  const arrow = 'w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer';

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9990] bg-black/90 backdrop-blur-sm" />
        <Dialog.Content
          dir={rtl ? 'rtl' : 'ltr'}
          onCloseAutoFocus={e => { e.preventDefault(); opener.current?.focus({ preventScroll: true }); }}
          {...(item.sentence ? {} : { 'aria-describedby': undefined })}
          onKeyDown={e => {
            if (items.length < 2) return;
            if (e.key === 'ArrowRight') step(rtl ? -1 : 1);
            if (e.key === 'ArrowLeft') step(rtl ? 1 : -1);
          }}
          className="fixed inset-0 z-[9991] overflow-y-auto p-4 sm:p-8 outline-none text-white"
          onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        >
          <div className="max-w-6xl mx-auto">
            <div className="flex justify-end mb-3">
              <Dialog.Close aria-label={t('projects.showcase.close')} className={arrow}><X className="w-5 h-5" /></Dialog.Close>
            </div>
            <Player key={item.url} item={item} />
            <div className="mt-5 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                {item.credit && <p className="text-sm text-white/60">{item.credit}</p>}
                <Dialog.Title className="text-xl sm:text-2xl font-semibold leading-snug">{item.title}</Dialog.Title>
                {item.sentence && <Dialog.Description className="mt-1 text-white/70 max-w-2xl">{item.sentence}</Dialog.Description>}
              </div>
              {items.length > 1 && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => step(-1)} aria-label={t('projects.showcase.previous')} className={arrow}><ChevronLeft className="w-5 h-5 rtl:rotate-180" /></button>
                  <button type="button" onClick={() => step(1)} aria-label={t('projects.showcase.next')} className={arrow}><ChevronRight className="w-5 h-5 rtl:rotate-180" /></button>
                </div>
              )}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/work-with-us" className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-fuchsia-500 font-medium">{t('projects.showcase.similar')}</Link>
              <Link to={item.href} className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20">{t('projects.showcase.more')}</Link>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
