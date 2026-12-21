// Full-size player opened from a project tile: plays with sound, steps through
// the current list, and links to the project page and the contact page.
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { publicAnonKey } from '/utils/supabase/info';
import { API_BASE } from '../../utils/api';
import { trackableKind, useVideoWatchTracking } from '../../hooks/useVideoWatchTracking';
import { detectVideoProvider, getBunnyEmbedUrl, getBunnyVideoGuid, getVimeoId, getYouTubeId } from '../../utils/videoProvider';
import { getStreamShape } from '../../utils/bunnyStream';
import { ProjectVideoGrid } from './ProjectVideoGrid';
import { trackEvent } from '../../contexts/TrackingContext';

export interface LightboxItem {
  /** The video to open with. */
  url: string;
  projectId: string;
  /** All of the project's videos, main one first. */
  videos: string[];
  title: string;
  credit: string | null;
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

/** `url` is the video on screen; gallery videos are counted apart from the main one. */
function report(item: LightboxItem, url: string, body: Record<string, unknown>, isPlay: boolean) {
  const isMain = url === item.videos[0];
  if (isPlay) trackEvent('project_video_play', { projectId: item.projectId, title: item.title });
  const path = isMain ? 'video-view' : 'gallery-play';
  const payload = isMain ? { addView: isPlay, ...body } : { url, addPlay: isPlay, ...body };
  fetch(`${API_BASE}/projects/${item.projectId}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${publicAnonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => { /* stats only */ });
}

function Player({ item, url }: { item: LightboxItem; url: string }) {
  const frame = useRef<HTMLIFrameElement & HTMLVideoElement>(null);
  const direct = detectVideoProvider(url) === 'direct';
  const [ratio, setRatio] = useState(16 / 9);
  useEffect(() => {
    const guid = getBunnyVideoGuid(url);
    let live = true;
    if (guid) getStreamShape(guid).then(s => { if (live && s) setRatio(s.width / s.height); });
    return () => { live = false; };
  }, [url]);
  useVideoWatchTracking({
    elementRef: frame,
    kind: trackableKind(url),
    enabled: true,
    bindKey: url,
    onView: () => report(item, url, { watchSeconds: 0 }, true),
    onWatch: (watchSeconds, engaged) => report(item, url, { watchSeconds, engaged }, false),
  });
  const cls = 'w-full h-full rounded-xl bg-black border-0';
  return (
    <div className={`mx-auto max-w-full ${item.videos.length > 1 ? '[--max-h:58dvh] lg:[--max-h:68dvh]' : '[--max-h:68dvh]'}`}
      style={{ aspectRatio: ratio, width: `min(100%, calc(var(--max-h) * ${ratio}))` }}>
      {direct
        ? <video ref={frame} src={url} controls autoPlay playsInline className={cls} />
        : <iframe ref={frame} src={playerUrl(url)} title={item.title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen className={cls} />}
    </div>
  );
}

export function VideoLightbox({ items, index, byProject, onIndex, onClose }: {
  items: LightboxItem[];
  index: number;
  /** Whether next/previous moves between projects (or between single videos). */
  byProject: boolean;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const item = items[index];
  // There is no Dialog.Trigger, so remember which tile to give focus back to.
  const opener = useRef(document.activeElement as HTMLElement | null);
  const [picked, setPicked] = useState<string | null>(null); // chosen from the grid
  const url = picked ?? item.url;
  const isMain = url === item.videos[0];
  const hasMore = item.videos.length > 1;
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLElement>(null);
  const smooth = (): ScrollBehavior => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [index]);
  // A project opened in this window counts like opening its page.
  useEffect(() => { trackEvent('project_open', { projectId: item.projectId, title: item.title }); }, [item.projectId, item.title]);
  const rtl = i18n.language === 'ar';
  const step = (d: number) => { setPicked(null); onIndex((index + d + items.length) % items.length); };
  const round = 'w-11 h-11 rounded-full text-white flex items-center justify-center shrink-0 cursor-pointer';
  const arrow = `${round} bg-white/10 hover:bg-white/20`;

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9990] bg-black/90 backdrop-blur-sm" />
        <Dialog.Content
          ref={scroller}
          dir={rtl ? 'rtl' : 'ltr'}
          onCloseAutoFocus={e => { e.preventDefault(); opener.current?.focus({ preventScroll: true }); }}
          {...(isMain && item.sentence ? {} : { 'aria-describedby': undefined })}
          onKeyDown={e => {
            if (items.length < 2) return;
            if (e.key === 'ArrowRight') step(rtl ? -1 : 1);
            if (e.key === 'ArrowLeft') step(rtl ? 1 : -1);
          }}
          className="fixed inset-0 z-[9991] overflow-y-auto p-4 sm:p-8 outline-none text-white"
          onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        >
          <div className={`mx-auto ${hasMore ? 'max-w-[1500px]' : 'max-w-6xl'}`}>
            <div className="sticky top-0 z-10 flex justify-end mb-3 pointer-events-none">
              <Dialog.Close aria-label={t('projects.showcase.close')} className={`${round} pointer-events-auto bg-neutral-800 hover:bg-neutral-700`}><X className="w-5 h-5" /></Dialog.Close>
            </div>
            <div className={hasMore ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 lg:items-start' : ''}>
            <div>
            <Player key={url} item={item} url={url} />
            <div className="mt-5 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                {item.credit && <p className="text-sm text-white/60">{item.credit}</p>}
                <Dialog.Title className="text-xl sm:text-2xl font-semibold leading-snug">{item.title}</Dialog.Title>
                {isMain && item.sentence && <Dialog.Description className="mt-1 text-white/70 max-w-2xl">{item.sentence}</Dialog.Description>}
              </div>
              {items.length > 1 && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => step(-1)} aria-label={t(byProject ? 'projects.showcase.previousProject' : 'projects.showcase.previous')} className={arrow}><ChevronLeft className="w-5 h-5 rtl:rotate-180" /></button>
                  <button type="button" onClick={() => step(1)} aria-label={t(byProject ? 'projects.showcase.nextProject' : 'projects.showcase.next')} className={arrow}><ChevronRight className="w-5 h-5 rtl:rotate-180" /></button>
                </div>
              )}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              {hasMore && (
                <button type="button" onClick={() => grid.current?.scrollIntoView({ behavior: smooth(), block: 'start' })}
                  className="lg:hidden inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-black font-medium cursor-pointer hover:bg-white/90">
                  {t('projects.showcase.seeVideos', { total: item.videos.length })}<ChevronDown className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <Link to="/work-with-us" className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-fuchsia-500 font-medium">{t('projects.showcase.similar')}</Link>
              <Link to={item.href} className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20">{t('projects.showcase.more')}</Link>
            </div>
            </div>
            {hasMore && (
              // Beside the player on large screens, with its own scroll; below it otherwise.
              <section key={index} ref={grid} className="mt-10 pb-10 scroll-mt-6 lg:mt-0 lg:p-1 lg:pe-2 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:overscroll-contain [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.3)_transparent]">
                <h3 className="text-lg font-semibold mb-4 lg:text-base lg:mb-3">{t('projects.showcase.allVideos')} <span className="text-white/50 font-normal">({item.videos.length})</span></h3>
                <ProjectVideoGrid videos={item.videos} title={item.title} current={url}
                  onPick={next => { setPicked(next); scroller.current?.scrollTo({ top: 0, behavior: smooth() }); }} />
              </section>
            )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
