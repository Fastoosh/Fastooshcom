// Video-first project list: large 16:9 tiles with a silent preview, the client,
// title and one sentence always visible, and one click to watch with sound.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Layers, Play } from 'lucide-react';
import { detectVideoProvider, getBunnyAutoThumbnailUrl, getBunnyVideoGuid } from '../../utils/videoProvider';
import { getStreamLength, getStreamShape } from '../../utils/bunnyStream';
import { categoriesOf, categorySlug } from '../../utils/projectCategories';
import { usePreviewTrigger, VideoPreview } from './VideoPreview';
import { VideoLightbox, type LightboxItem } from './VideoLightbox';

export interface ShowcaseProject {
  id: string;
  slug?: string;
  title: string;
  category: string;
  categories?: string[] | null;
  imageUrl: string;
  videoUrl?: string;
  client?: string;
  description?: string;
  screenshots?: string[];
  featured?: boolean;
}

export const pageOf = (p: ShowcaseProject) => `/projects/${p.slug || p.id}`;
const FIRST = 8;               // tiles before "Show all"
const VERTICAL_MAX = 10;       // videos in the vertical row
const VERTICAL_PER_PROJECT = 2;
const VERTICAL_PROBES = 12;    // gallery items checked per project

// Partners we produce for: the title is the end brand, so credit reads "with …".
const PARTNERS: Record<string, string> = { vadela: 'Vadela', adhoc: 'ADHOC', technocratie: 'Technocratie', bluelions: 'BlueLions' };

const norm = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const firstSentence = (s = '') => s.trim().split(/(?<=[.!?؟])\s+/)[0] ?? '';
/** Main video first, then the gallery's videos, each once. Images are left out. */
function projectVideos(p: ShowcaseProject): string[] {
  const seen = new Set<string>();
  return [p.videoUrl ?? '', ...(p.screenshots ?? [])].filter(url => {
    const key = getBunnyVideoGuid(url) ?? url?.trim();
    if (!key || seen.has(key)) return false;
    if (url !== p.videoUrl && detectVideoProvider(url) === 'unknown') return false;
    seen.add(key);
    return true;
  });
}
const fmtLength = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

export const toItem = (p: ShowcaseProject, url: string, credit: string | null): LightboxItem => ({
  url, videos: projectVideos(p), projectId: p.id, title: p.title, credit,
  sentence: firstSentence(p.description), href: pageOf(p),
});

/** "with Vadela", the client's name, or null when it would repeat the title. */
export function useCredit() {
  const { t } = useTranslation();
  return (p: Pick<ShowcaseProject, 'title' | 'client'>): string | null => {
    const client = norm(p.client);
    const title = norm(p.title);
    if (!client || client === title) return null;
    if (client === 'internal') return t('projects.showcase.studioProject');
    if (PARTNERS[client]) return t('projects.showcase.with', { name: PARTNERS[client] });
    return p.client!.trim();
  };
}

function Tile({ project, credit, categoryLabel, heading: Heading, paused, onOpen }: {
  project: ShowcaseProject; credit: string | null; categoryLabel: string;
  heading: 'h2' | 'h3';
  /** No previews behind the open player. */
  paused: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { ref, active, touch, handlers } = usePreviewTrigger<HTMLAnchorElement>();
  const guid = getBunnyVideoGuid(project.videoUrl);
  const total = useMemo(() => projectVideos(project).length, [project]);
  const [length, setLength] = useState<number | null>(null);

  useEffect(() => {
    if (!guid || !ref.current) return;
    let live = true;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      getStreamLength(guid).then(s => { if (live) setLength(s); });
    }, { rootMargin: '200px' });
    io.observe(ref.current);
    return () => { live = false; io.disconnect(); };
  }, [guid, ref]);

  return (
    // A real link, so search engines and "open in new tab" reach the project
    // page. A plain click plays the video; without a video it follows the link.
    <Link ref={ref} to={pageOf(project)} {...handlers}
      onClick={e => {
        if (!project.videoUrl?.trim() || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen();
      }}
      className="group block w-full text-start cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-4 focus-visible:ring-offset-black">
      <span className="relative block aspect-video rounded-2xl overflow-hidden bg-white/5 border border-white/10">
        <VideoPreview guid={guid} cover={project.imageUrl} active={active && !paused} once={touch} />
        {total > 1 && (
          <span className="absolute top-3 end-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-xs">
            <Layers className="w-3 h-3" aria-hidden="true" />{t('projects.showcase.videoCount', { total })}
          </span>
        )}
        {project.videoUrl?.trim() && <span className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-xs tabular-nums" dir="ltr">
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />{length ? fmtLength(length) : <span className="sr-only">{t('projects.showcase.watch')}</span>}
        </span>}
      </span>
      <div className="pt-4">
        <span className="block text-sm text-white/60">{[credit, categoryLabel].filter(Boolean).join(' · ')}</span>
        <Heading className="mt-1 text-xl md:text-2xl font-semibold text-white leading-snug">{project.title}</Heading>
        <span className="mt-1.5 text-white/70 leading-relaxed line-clamp-2">{firstSentence(project.description)}</span>
      </div>
    </Link>
  );
}

interface VerticalVideo { url: string; guid: string; project: ShowcaseProject }

function VerticalTile({ video, paused, onOpen }: { video: VerticalVideo; paused: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  const { ref, active, touch, handlers } = usePreviewTrigger<HTMLButtonElement>();
  return (
    <button ref={ref} type="button" onClick={onOpen} {...handlers} aria-label={t('projects.showcase.play', { title: video.project.title })}
      className="snap-start shrink-0 w-40 sm:w-52 text-start cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
      <span className="relative block aspect-[9/16] rounded-2xl overflow-hidden bg-white/5 border border-white/10">
        <VideoPreview guid={video.guid} cover={getBunnyAutoThumbnailUrl(video.url) ?? ''} active={active && !paused} once={touch} />
      </span>
      <span className="block pt-2 text-sm text-white/80 truncate">{video.project.title}</span>
    </button>
  );
}

/** Finds vertical videos in the galleries, a couple per project, once `enabled`. */
function useVerticalVideos(projects: ShowcaseProject[], enabled: boolean) {
  const [videos, setVideos] = useState<VerticalVideo[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    Promise.all(projects.map(async project => {
      const found: VerticalVideo[] = [];
      const items = (project.screenshots ?? [])
        .map(url => ({ url, guid: getBunnyVideoGuid(url) }))
        .filter((v): v is { url: string; guid: string } => !!v.guid)
        .slice(0, VERTICAL_PROBES);
      for (let i = 0; i < items.length && found.length < VERTICAL_PER_PROJECT && live; i += 4) {
        const batch = items.slice(i, i + 4);
        const shapes = await Promise.all(batch.map(v => getStreamShape(v.guid)));
        batch.forEach((v, n) => {
          const s = shapes[n];
          if (s && s.height > s.width * 1.2 && found.length < VERTICAL_PER_PROJECT) found.push({ ...v, project });
        });
      }
      return found;
    })).then(all => { if (live) setVideos(all.flat().slice(0, VERTICAL_MAX)); });
    return () => { live = false; };
  }, [projects, enabled]);
  return videos;
}

/** The same tiles and player without filters, for a short hand-picked list. */
export function FeaturedShowcase({ projects, categoryLabel }: {
  projects: ShowcaseProject[];
  categoryLabel: (category: string) => string;
}) {
  const creditFor = useCredit();
  const [open, setOpen] = useState<number | null>(null);
  const playable = projects.filter(p => p.videoUrl?.trim());
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-start gap-x-8 gap-y-12">
        {projects.map(p => (
          <Tile key={p.id} project={p} heading="h3" credit={creditFor(p)} categoryLabel={categoriesOf(p).map(categoryLabel).join(', ')} paused={open !== null} onOpen={() => setOpen(playable.indexOf(p))} />
        ))}
      </div>
      {open !== null && playable[open] && (
        <VideoLightbox items={playable.map(p => toItem(p, p.videoUrl!, creditFor(p)))} index={open} byProject onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

export function ProjectShowcase({ projects, categoryLabel, allLabel }: {
  projects: ShowcaseProject[];
  categoryLabel: (category: string) => string;
  allLabel: string;
}) {
  const { t } = useTranslation();
  const creditFor = useCredit();
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<{ list: 'main' | 'vertical'; index: number } | null>(null);
  const [nearEnd, setNearEnd] = useState(false);
  const verticalRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => [...new Set(projects.flatMap(categoriesOf))], [projects]);
  // Kept in the address, so a filtered list can be shared and Back returns to it.
  const [params, setParams] = useSearchParams();
  const category = categories.find(c => categorySlug(c) === params.get('category')) ?? 'all';
  const chooseCategory = (c: string) => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      if (c === 'all') next.delete('category'); else next.set('category', categorySlug(c));
      return next;
    }, { replace: true, preventScrollReset: true });
    setShowAll(false);
  };
  const matching = category === 'all' ? projects : projects.filter(p => categoriesOf(p).includes(category));
  // Only these can open in the player.
  const playable = matching.filter(p => p.videoUrl?.trim());
  const shown = showAll ? matching : matching.slice(0, FIRST);

  useEffect(() => {
    if (!verticalRef.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNearEnd(true); io.disconnect(); } }, { rootMargin: '800px' });
    io.observe(verticalRef.current);
    return () => io.disconnect();
  }, []);
  const vertical = useVerticalVideos(projects, nearEnd);

  // Next/previous covers every matching project, not just the tiles on screen.
  const items = open?.list === 'vertical'
    ? vertical.map(v => toItem(v.project, v.url, creditFor(v.project)))
    : playable.map(p => toItem(p, p.videoUrl!, creditFor(p)));

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-10 justify-center">
        {['all', ...categories].map(c => (
          <button key={c} type="button" aria-pressed={c === category} onClick={() => chooseCategory(c)}
            className={`px-4 py-2 rounded-full text-sm cursor-pointer border transition-colors ${c === category ? 'bg-white text-black border-white' : 'bg-white/5 text-white/70 border-white/15 hover:text-white hover:bg-white/10'}`}>
            {c === 'all' ? allLabel : categoryLabel(c)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-x-8 gap-y-14">
        {shown.map(p => (
          <Tile key={p.id} project={p} heading="h2" credit={creditFor(p)} categoryLabel={categoriesOf(p).map(categoryLabel).join(', ')} paused={!!open} onOpen={() => setOpen({ list: 'main', index: playable.indexOf(p) })} />
        ))}
      </div>
      {matching.length > shown.length && (
        <div className="text-center mt-14">
          <button type="button" onClick={() => setShowAll(true)} className="px-8 py-4 rounded-xl bg-white/5 border border-white/20 hover:bg-white/10 text-white cursor-pointer">
            {t('projects.showcase.showAll', { total: matching.length })}
          </button>
        </div>
      )}

      <div ref={verticalRef}>
        {vertical.length > 0 && (
          <section className="mt-24">
            <h2 className="text-3xl md:text-4xl tracking-tight">{t('projects.showcase.verticalTitle')}</h2>
            <p className="mt-2 mb-8 text-white/60">{t('projects.showcase.verticalSubtitle')}</p>
            <div className="flex gap-4 overflow-x-auto snap-x pb-4 p-1">
              {vertical.map((v, i) => <VerticalTile key={v.guid} video={v} paused={!!open} onOpen={() => setOpen({ list: 'vertical', index: i })} />)}
            </div>
          </section>
        )}
      </div>

      {open && items[open.index] && (
        <VideoLightbox items={items} index={open.index} byProject={open.list === 'main'} onIndex={index => setOpen({ ...open, index })} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
