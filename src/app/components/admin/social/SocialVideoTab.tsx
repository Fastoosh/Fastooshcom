// Admin → Social video: a project's films in a grid, ready to post. Moments are
// found automatically, then every clip, length and change can be adjusted.
// Everything is made in this browser; nothing is uploaded.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  ArrowLeft, ArrowRight, Copy, Download, Image as ImageIcon, Loader2, Pause, Play, Plus, Sparkles, Square, Trash2,
} from 'lucide-react';
import { BUNNY_CDN_HOSTNAME, getBunnyVideoGuid } from '../../../utils/videoProvider';
import type { Project } from '../adminShared';
import {
  DEFAULT_RECIPE, FORMATS, analyse, bestMoments, draftTiles, filmInOrder,
  layout, momentsOfAll, openVideo, tileTimes,
  type Clip, type Ease, type Format, type Recipe, type Transition, type WaveOrder,
} from './reel';
import {
  DEFAULT_STORY, drawScene, exportMp4, framesFor, needsGrid, sceneLength, storyOf, timeline,
  type Extras, type LabelWhen, type Story,
} from './story';
import { CanvasSink } from 'mediabunny';
import { projectId as supabaseProject, publicAnonKey } from '/utils/supabase/info';
import { useLogo } from '../../../context/LogoContext';
import { DISPLAY_FONTS, PALETTE, displayFont, fontUrl, hexOf, type HomeStyle, type PaletteKey } from '../../home/homeStyle';

type Source = 'all' | 'one';
type PickMode = 'best' | 'order';
interface Saved { recipe: Recipe; source: Source; video: string; pick: PickMode; clipLength: number; screens: number; pool: Clip[] }

/** Tiles per format that crop the films the least. */
const GRIDS: Record<Format, [number, number]> = { '16:9': [3, 3], '1:1': [2, 3], '4:5': [2, 4], '9:16': [2, 5] };
const field = 'bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-violet-400';
const opt = 'bg-[#1b1830]';
const thumbOf = (video: string) => `https://${BUNNY_CDN_HOSTNAME}/${getBunnyVideoGuid(video)}/thumbnail.jpg`;
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const storeKey = (id: string) => `fastoosh_social_${id}`;

function videosOf(p: Project | undefined) {
  if (!p) return [];
  return [...new Set([p.videoUrl, ...(p.screenshots ?? [])].filter(v => !!getBunnyVideoGuid(v)))];
}

// ── Brand: the Style tab's colours and heading font, and the site logo ─────

const SETTINGS_URL = `https://${supabaseProject}.supabase.co/functions/v1/make-server-e07959ec/settings`;

function useHomeStyle() {
  const [style, setStyle] = useState<HomeStyle | null>(null);
  useEffect(() => {
    fetch(SETTINGS_URL, { headers: { Authorization: `Bearer ${publicAnonKey}` } })
      .then(r => r.json())
      .then(({ data }) => setStyle(data?.homeStyle && typeof data.homeStyle === 'object' ? data.homeStyle : {}))
      .catch(() => setStyle({}));
  }, []);
  return style;
}

/** Loads a heading font into this page so the canvas can draw with it. */
function useCanvasFont(family: string, weight: number) {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    const f = DISPLAY_FONTS.find(x => x.family === family);
    if (!f) return;
    const href = fontUrl(f.family, f.axes);
    if (!document.querySelector(`link[href="${href}"]`)) document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
    let live = true;
    Promise.all([document.fonts.load(`${weight} 80px "${family}"`), document.fonts.load(`600 80px "${family}"`)])
      .then(() => { if (live) setReady(n => n + 1); }).catch(() => {});
    return () => { live = false; };
  }, [family, weight]);
  return ready;
}

/** The logo as a picture the canvas may use (null when it can't be read). */
function useLogoImage(url: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    setImg(null);
    if (!url) return;
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => {
      try {
        // A picture from a server that does not allow it would spoil the export.
        const c = document.createElement('canvas'); c.width = c.height = 1;
        const x = c.getContext('2d')!; x.drawImage(i, 0, 0); x.getImageData(0, 0, 1, 1);
        setImg(i);
      } catch { setImg(null); }
    };
    i.src = url;
  }, [url]);
  return img;
}

const isDark = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.55;
};

const brandColours = (hs: HomeStyle) =>
  [...new Set([...(Object.keys(PALETTE) as PaletteKey[]).map(k => hexOf(`@${k}`, hs).toLowerCase()), '#ffffff', '#000000', DEFAULT_RECIPE.background])];

function storyFor(p: Project, hs: HomeStyle): Story {
  const f = displayFont(hs);
  return {
    ...DEFAULT_STORY,
    label: { when: 'start', title: p.title, client: p.client ?? '' },
    colours: { bg: hexOf('@indigo', hs), ink: '#ffffff', accent: hexOf('@sun', hs) },
    font: f.family, weight: f.weight,
  };
}

// ── Small parts ──────────────────────────────────────────────────────────────

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-xs text-white/80 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 accent-violet-500" />
      <span>{children}</span>
    </label>
  );
}

function Swatches({ label, value, colours, onChange }: { label: string; value: string; colours: string[]; onChange: (c: string) => void }) {
  const same = (c: string) => value.toLowerCase() === c.toLowerCase();
  return (
    <div className="space-y-1">
      <span className="text-xs text-white/70">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {colours.map(c => (
          <button key={c} type="button" title={c} aria-label={`${label}: ${c}`} aria-pressed={same(c)} onClick={() => onChange(c)}
            className={`w-6 h-6 rounded-full border ${same(c) ? 'border-white ring-2 ring-violet-400' : 'border-white/25'}`} style={{ background: c }} />
        ))}
        <input type="color" value={value} onChange={e => onChange(e.target.value)} aria-label={`${label}: any colour`} className="w-7 h-7 rounded bg-transparent cursor-pointer" />
      </div>
    </div>
  );
}

function TileSelect({ value, count, onChange }: { value: number; count: number; onChange: (n: number) => void }) {
  return (
    <select value={value < count ? value : -1} onChange={e => onChange(Number(e.target.value))} className={field}>
      <option value={-1} className={opt}>Middle tile</option>
      {Array.from({ length: count }, (_, k) => <option key={k} value={k} className={opt}>Tile {k + 1}</option>)}
    </select>
  );
}

function Panel({ title, children, note }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="text-white font-semibold text-sm">{title}</h3>
      {note && <p className="text-white/45 text-xs mt-1">{note}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Range({ label, value, min, max, step, unit = 's', onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <label className="block text-xs text-white/70">
      <span className="flex justify-between">{label}<output className="tabular-nums text-white/90">{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-violet-500" />
    </label>
  );
}

function Choice<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`px-2.5 py-1 rounded-md text-xs ${value === v ? 'bg-violet-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{label}</button>
      ))}
    </div>
  );
}

/** A small picture of the middle of a moment. */
const frameCache = new Map<string, Promise<string>>();
function useMomentFrame(clip: Clip | undefined) {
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

function ClipBlock({ clip, width, selected, onClick }: { clip: Clip; width: number; selected: boolean; onClick: () => void }) {
  const src = useMomentFrame(clip);
  return (
    <button type="button" onClick={onClick} title={`From ${fmt(clip.start)}, ${clip.length} s`}
      className={`relative h-12 flex-none overflow-hidden rounded-md border-2 bg-black ${selected ? 'border-violet-400' : 'border-transparent hover:border-white/40'}`}
      style={{ width }}>
      {src && <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover opacity-80" />}
      <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-[10px] text-white px-1 truncate">{clip.length}s</span>
    </button>
  );
}

// ── Preview ──────────────────────────────────────────────────────────────────

/** Plays the recipe with the same drawing as the export, so what you see is
 *  what the file will be. */
function Player({ recipe, time, onTime, playing, onPlaying, safeZones, extras, look }: {
  recipe: Recipe; time: React.MutableRefObject<number>; onTime: (t: number) => void; playing: boolean; onPlaying: (p: boolean) => void; safeZones: boolean;
  /** Logo and logo text for the end card; `look` changes when they or the font finish loading. */
  extras: Extras; look: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLCanvasElement | null>(null);
  const total = sceneLength(recipe);
  const key = JSON.stringify(recipe) + look;
  const seekTo = useRef<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [scrub, setScrub] = useState(0);
  const { W, H } = layout(recipe);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !total) return;
    first.current = null;
    let engine = framesFor(recipe), stop = false, last = time.current, raf = 0;
    let clock = performance.now() - time.current * 1000;
    const render = async (t: number) => {
      if (t < last - 1e-3) { engine.close(); engine = framesFor(recipe); }
      last = t;
      setBusy(true);
      const shown = needsGrid(recipe, t) ? await engine.advance(t).catch(() => new Map()) : new Map();
      setBusy(false);
      if (stop) return;
      drawScene(ctx, recipe, t, (k, i) => shown.get(`${k}:${i}`) ?? null, { ...extras, first: first.current });
      if (t < 1e-3) {
        // The first frame, for the loop at the end.
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d')!.drawImage(ctx.canvas, 0, 0);
        first.current = c;
      }
      time.current = t; setScrub(t); onTime(t);
    };
    const loop = async () => {
      if (stop) return;
      if (seekTo.current !== null) { const s = seekTo.current; seekTo.current = null; clock = performance.now() - s * 1000; engine.close(); engine = framesFor(recipe); last = s; await render(s); }
      else if (playing) {
        let t = (performance.now() - clock) / 1000;
        if (t >= total) { t = 0; clock = performance.now(); }
        await render(t);
      }
      raf = requestAnimationFrame(loop);
    };
    render(Math.min(time.current, total - 1e-3)).then(() => { raf = requestAnimationFrame(loop); });
    return () => { stop = true; cancelAnimationFrame(raf); engine.close(); };
  }, [key, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Outside callers (a clip clicked in the timeline) move the time.
  useEffect(() => {
    const el = canvas.current;
    const hear = (e: Event) => { seekTo.current = (e as CustomEvent<number>).detail; };
    el?.addEventListener('seek', hear);
    return () => el?.removeEventListener('seek', hear);
  }, []);

  const portrait = H > W;
  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
      <div className="relative mx-auto" style={{ maxWidth: portrait ? `${(W / H) * 62}vh` : '100%' }}>
        <canvas ref={canvas} id="social-canvas" width={W} height={H} className="block w-full h-auto rounded-lg bg-black" />
        {safeZones && recipe.format === '9:16' && <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[13%] bg-red-500/25 border-b border-red-400/60 text-[10px] text-red-100 p-1">Covered by Instagram (top)</div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[20%] bg-red-500/25 border-t border-red-400/60 text-[10px] text-red-100 p-1">Covered by Instagram (bottom)</div>
        </>}
        {busy && !playing && <Loader2 className="absolute top-3 right-3 w-5 h-5 text-white/70 animate-spin" />}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={() => onPlaying(!playing)} disabled={!total} aria-label={playing ? 'Pause' : 'Play'}
          className="w-9 h-9 grid place-items-center rounded-full bg-violet-600 text-white disabled:opacity-40">
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        <input type="range" min={0} max={Math.max(0.01, total)} step={1 / 30} value={Math.min(scrub, total)} aria-label="Time"
          onChange={e => { const v = Number(e.target.value); setScrub(v); seekTo.current = v; }} className="flex-1 accent-violet-500" />
        <span className="text-xs text-white/60 tabular-nums w-24 text-right">{fmt(scrub)} / {fmt(total)}</span>
      </div>
    </div>
  );
}

// ── The tab ──────────────────────────────────────────────────────────────────

export function SocialVideoTab({ projects }: { projects: Project[] }) {
  const [params, setParams] = useSearchParams();
  // Hidden projects are never offered: a confidential film can't go out by mistake.
  const usable = useMemo(() => projects.filter(p => !p.hidden && videosOf(p).length), [projects]);
  const projectId = params.get('project') && usable.some(p => p.id === params.get('project')) ? params.get('project')! : usable[0]?.id;
  const project = usable.find(p => p.id === projectId);
  const videos = useMemo(() => videosOf(project), [project]);

  const [source, setSource] = useState<Source>('all');
  const [video, setVideo] = useState('');
  const [pick, setPick] = useState<PickMode>('best');
  const [clipLength, setClipLength] = useState(4);
  const [screens, setScreens] = useState(3);
  const [pool, setPool] = useState<Clip[]>([]);
  const [recipe, setRecipe] = useState<Recipe>({ ...DEFAULT_RECIPE, tiles: [] });
  const [finding, setFinding] = useState<{ done: number; total: number } | null>(null);
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<{ tile: number; index: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [safeZones, setSafeZones] = useState(true);
  const [exporting, setExporting] = useState<{ p: number; stop: AbortController } | null>(null);
  const [result, setResult] = useState<{ url: string; size: number; seconds: number; name: string } | null>(null);
  const [error, setError] = useState('');
  const [durations, setDurations] = useState<Record<string, number>>({});
  const time = useRef(0);
  const [now, setNow] = useState(0);

  // Brand from the Style tab and the site logo.
  const homeStyle = useHomeStyle();
  const { logoDarkUrl, logoLightUrl, logoText } = useLogo();
  const story = storyOf(recipe);
  const fontReady = useCanvasFont(story.font, story.weight);
  const logoUrl = isDark(story.colours.bg) ? logoDarkUrl || logoLightUrl : logoLightUrl || logoDarkUrl;
  const logoImg = useLogoImage(story.card.on && story.card.logo ? logoUrl : null);
  const extras = useMemo<Extras>(() => ({ logo: logoImg, logoText }), [logoImg, logoText]);
  const look = `${fontReady}|${logoImg?.src ?? ''}|${logoText}`;
  const colours = useMemo(() => brandColours(homeStyle ?? {}), [homeStyle]);

  // The last recipe of each project is kept in this browser.
  useEffect(() => {
    if (!project) return;
    setResult(null); setError(''); setNote(''); setSelected(null); setPlaying(false); time.current = 0;
    try {
      const s: Saved | null = JSON.parse(localStorage.getItem(storeKey(project.id)) || 'null');
      if (s?.recipe?.tiles) {
        setRecipe(s.recipe); setSource(s.source); setVideo(s.video); setPick(s.pick); setClipLength(s.clipLength); setScreens(s.screens); setPool(s.pool ?? []);
        return;
      }
    } catch { /* start fresh */ }
    setRecipe({ ...DEFAULT_RECIPE, tiles: [] }); setSource(videos.length > 1 ? 'all' : 'one'); setVideo(videos[0] ?? ''); setPick('best'); setPool([]);
    setClipLength(videos.length > 1 ? 4 : 3); setScreens(videos.length > 1 ? 3 : 2);
  }, [project?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!project || !recipe.tiles.length) return;
    const s: Saved = { recipe, source, video, pick, clipLength, screens, pool };
    try { localStorage.setItem(storeKey(project.id), JSON.stringify(s)); } catch { /* full */ }
  }, [project, recipe, source, video, pick, clipLength, screens, pool]);

  // Recipes made before the opening and end card existed get them once.
  useEffect(() => {
    if (project && homeStyle && recipe.tiles.length && !recipe.story) setRecipe(r => (r.story ? r : { ...r, story: storyFor(project, homeStyle) }));
  }, [project, homeStyle, recipe.tiles.length, recipe.story]);

  // Film lengths, for the start sliders.
  const needDuration = (v: string) => {
    if (durations[v] !== undefined) return;
    openVideo(v, 320).then(x => setDurations(d => ({ ...d, [v]: x.duration }))).catch(() => {});
  };

  const n = recipe.cols * recipe.rows;
  const tl = timeline(recipe);
  const total = tl.total;
  const set = (patch: Partial<Recipe>) => { setResult(null); setRecipe(r => ({ ...r, ...patch })); };
  const setStory = (f: (s: Story) => Story) => { setResult(null); setRecipe(r => ({ ...r, story: f(storyOf(r)) })); };
  /** A new layout: the moments found are spread again. */
  const redraft = (patch: Partial<Recipe>, s = screens, from = pool) => {
    setSelected(null); setResult(null);
    setRecipe(r => {
      const next = { ...r, ...patch };
      return { ...next, tiles: from.length ? draftTiles(from, next.cols, next.rows, s) : [] };
    });
  };

  const find = async () => {
    if (!project) return;
    setError(''); setNote(''); setResult(null); setPlaying(false); time.current = 0;
    try {
      if (source === 'all') {
        setFinding({ done: 0, total: videos.length });
        const { moments, alike } = await momentsOfAll(videos, clipLength, done => setFinding({ done, total: videos.length }));
        if (!moments.length) throw new Error('No video of this project could be read.');
        setPool(moments);
        redraft({}, screens, moments);
        setNote(`${moments.length} videos looked at.${alike ? ` ${alike} look like another one (other language versions) and are used last.` : ''}`);
      } else {
        const v = video || videos[0];
        setFinding({ done: 0, total: 1 });
        const a = await analyse(v);
        setDurations(d => ({ ...d, [v]: a.duration }));
        const want = n * screens;
        const moments = pick === 'best' ? bestMoments(a, want, clipLength) : filmInOrder(a, want, clipLength);
        setPool(moments);
        redraft({}, screens, moments);
        setNote(pick === 'best'
          ? `${fmt(a.duration)} film. ${moments.length} different moments found${moments.length < want ? ` (fewer than the ${want} places: the last screen repeats some; try shorter clips or fewer screens)` : ''}.`
          : `${fmt(a.duration)} film, shown in order in ${moments.length} parts of ${moments[0]?.length ?? clipLength} s.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong while reading the videos.');
    } finally { setFinding(null); }
  };

  const sel = selected && recipe.tiles[selected.tile]?.[selected.index];
  useEffect(() => { if (sel) needDuration(sel.video); }, [sel?.video]); // eslint-disable-line react-hooks/exhaustive-deps
  const editTile = (tile: number, f: (clips: Clip[]) => Clip[]) => {
    setResult(null);
    setRecipe(r => ({ ...r, tiles: r.tiles.map((c, k) => (k === tile ? f([...c]) : c)) }));
  };
  const editClip = (patch: Partial<Clip>) => {
    if (!selected) return;
    editTile(selected.tile, clips => clips.map((c, i) => (i === selected.index ? { ...c, ...patch } : c)));
  };
  const seek = (t: number) => {
    setPlaying(false);
    document.getElementById('social-canvas')?.dispatchEvent(new CustomEvent('seek', { detail: t }));
  };
  const showClip = (tile: number, index: number) => {
    setSelected({ tile, index });
    const cells = layout(recipe).cells;
    if (cells[tile]) seek(tileTimes(recipe, cells[tile], recipe.tiles[tile]).begins[index] + 0.05);
  };

  const run = async () => {
    if (!project) return;
    const stop = new AbortController();
    setPlaying(false); setResult(null); setError(''); setExporting({ p: 0, stop });
    try {
      await document.fonts.load(`${story.weight} 80px "${story.font}"`).catch(() => {});
      const r = await exportMp4(recipe, { extras, signal: stop.signal, onProgress: p => setExporting(x => (x ? { ...x, p } : x)) });
      const name = `${project.slug || 'project'}-${recipe.format.replace(':', 'x')}.mp4`;
      setResult({ url: URL.createObjectURL(r.blob), size: r.size, seconds: r.seconds, name });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError(`Export failed: ${e instanceof Error ? e.message : 'unknown error'}. Chrome or Edge on a computer is needed.`);
    } finally { setExporting(null); }
  };
  const cover = () => {
    const c = document.getElementById('social-canvas') as HTMLCanvasElement | null;
    c?.toBlob(b => {
      if (!b) return;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `${project?.slug || 'project'}-${recipe.format.replace(':', 'x')}-cover.png` });
      a.click();
    }, 'image/png');
  };

  if (!usable.length) return <p className="text-white/60">No visible project has a Bunny video yet.</p>;

  const pxPerSecond = 14;
  const hint = recipe.format === '9:16'
    ? 'Stories show up to 60 s each; Reels and Shorts work best under 30 s.'
    : 'LinkedIn and Instagram feed videos work best under 30 s.';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Social video</h2>
        <p className="text-white/45 text-sm mt-1 max-w-3xl">A project's films in a grid, ready to post on LinkedIn or Instagram. The best moments are found for you; then change any clip, its timing and the way tiles change. Made in this browser: nothing is uploaded or published.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[22rem_minmax(0,1fr)] items-start">
        {/* ── Settings ── */}
        <div className="space-y-4">
          <Panel title="1. Project and films">
            <select value={projectId} onChange={e => setParams({ tab: 'social', project: e.target.value })} className={`${field} w-full`}>
              {usable.map(p => <option key={p.id} value={p.id} className={opt}>{p.title} ({videosOf(p).length} video{videosOf(p).length === 1 ? '' : 's'})</option>)}
            </select>
            <Choice value={source} onChange={v => { setSource(v); if (v === 'one') { setClipLength(3); setScreens(2); } else { setClipLength(4); setScreens(3); } }}
              options={[['all', `All its videos (${videos.length})`], ['one', 'One video']]} />
            {source === 'one' && <>
              <div className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {videos.map((v, i) => (
                  <button key={v} type="button" onClick={() => setVideo(v)} title={i === 0 ? 'Main video' : `Video ${i + 1}`}
                    className={`relative aspect-video rounded overflow-hidden border-2 ${(video || videos[0]) === v ? 'border-violet-400' : 'border-transparent'}`}>
                    <img src={thumbOf(v)} alt={i === 0 ? 'Main video' : `Video ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                    {i === 0 && <span className="absolute top-0 left-0 bg-violet-600 text-[9px] text-white px-1">Main</span>}
                  </button>
                ))}
              </div>
              <Choice value={pick} onChange={(v: PickMode) => setPick(v)} options={[['best', 'Best moments'], ['order', 'Whole film in order']]} />
            </>}
            <Range label="Clip length" value={clipLength} min={1} max={10} step={0.5} onChange={setClipLength} />
            <Range label="Screens (clips per tile)" value={screens} min={1} max={8} step={1} unit="" onChange={s => { setScreens(s); if (pool.length) redraft({}, s); }} />
            <button type="button" onClick={find} disabled={!!finding}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600 disabled:opacity-60">
              {finding ? <><Loader2 className="w-4 h-4 animate-spin" />Looking at {finding.total > 1 ? `${finding.done} of ${finding.total} videos` : 'the film'}…</> : <><Sparkles className="w-4 h-4" />{pool.length ? 'Find the moments again' : 'Find the best moments'}</>}
            </button>
            {note && <p className="text-xs text-white/60">{note}</p>}
          </Panel>

          <Panel title="2. Format and grid">
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(FORMATS) as Format[]).map(f => (
                <button key={f} type="button" aria-pressed={recipe.format === f}
                  onClick={() => { const [cols, rows] = GRIDS[f]; redraft({ format: f, cols, rows }); }}
                  className={`text-left rounded-lg px-2.5 py-2 border ${recipe.format === f ? 'border-violet-400 bg-violet-600/20' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                  <span className="block text-sm text-white">{FORMATS[f].label}</span>
                  <span className="block text-[11px] text-white/45">{FORMATS[f].w}×{FORMATS[f].h} · {FORMATS[f].where}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Range label="Columns" value={recipe.cols} min={1} max={6} step={1} unit="" onChange={cols => redraft({ cols })} />
              <Range label="Rows" value={recipe.rows} min={1} max={6} step={1} unit="" onChange={rows => redraft({ rows })} />
            </div>
            <Choice value={recipe.fit} onChange={fit => set({ fit })} options={[['fill', 'Fill the frame (crop)'], ['fit', 'Keep 16:9 tiles']]} />
            <div className="grid grid-cols-2 gap-3">
              <Range label="Space between" value={recipe.gap} min={0} max={48} step={2} unit="px" onChange={gap => set({ gap })} />
              <Range label="Rounded corners" value={recipe.radius} min={0} max={48} step={2} unit="px" onChange={radius => set({ radius })} />
            </div>
            <Swatches label="Background colour" value={recipe.background} colours={colours} onChange={background => set({ background })} />
            {recipe.format === '9:16' && (
              <label className="flex items-center gap-2 text-xs text-white/70">
                <input type="checkbox" checked={safeZones} onChange={e => setSafeZones(e.target.checked)} className="accent-violet-500" />
                Show the parts Instagram covers (not in the file)
              </label>
            )}
          </Panel>

          <Panel title="3. Timing and changes" note="Applies to every tile. Each clip's own start and length are set by clicking it under the preview.">
            <button type="button" disabled={!recipe.tiles.length}
              onClick={() => set({ tiles: recipe.tiles.map(clips => clips.map(c => ({ ...c, length: clipLength }))) })}
              className="text-xs text-violet-300 hover:text-violet-200 disabled:opacity-40">Give every clip the clip length above ({clipLength} s)</button>
            <div className="space-y-1.5">
              <span className="text-xs text-white/70">Change</span>
              <Choice value={recipe.transition} onChange={(transition: Transition) => set({ transition })} options={[['cut', 'Cut'], ['fade', 'Fade'], ['slide', 'Slide'], ['zoom', 'Zoom']]} />
            </div>
            {recipe.transition !== 'cut' && <>
              <Range label="Change duration" value={recipe.transitionLength} min={0.1} max={1.5} step={0.05} onChange={transitionLength => set({ transitionLength })} />
              <div className="space-y-1.5">
                <span className="text-xs text-white/70">Easing</span>
                <Choice value={recipe.ease} onChange={(ease: Ease) => set({ ease })} options={[['linear', 'Linear'], ['smooth', 'Smooth'], ['out', 'Ease out'], ['snappy', 'Snappy']]} />
              </div>
            </>}
            <div className="space-y-1.5">
              <span className="text-xs text-white/70">Tiles change</span>
              <Choice value={recipe.waveOrder} onChange={(waveOrder: WaveOrder) => set({ waveOrder })} options={[['together', 'All together'], ['rows', 'One by one'], ['diagonal', 'In a wave'], ['random', 'Random']]} />
            </div>
            {recipe.waveOrder !== 'together' && <Range label="Delay between tiles" value={recipe.wave} min={0.02} max={0.6} step={0.02} onChange={wave => set({ wave })} />}
          </Panel>

          {recipe.tiles.length > 0 && (
            <Panel title="4. Opening, name and ending" note="Colours and heading font start from the Style tab. All of it is in the preview and in the file.">
              <Check checked={story.intro.on} onChange={on => setStory(s => ({ ...s, intro: { ...s.intro, on } }))}>Open on one tile full screen, then zoom out to the grid</Check>
              {story.intro.on && <div className="pl-5 space-y-2">
                <TileSelect value={story.intro.tile} count={n} onChange={tile => setStory(s => ({ ...s, intro: { ...s.intro, tile } }))} />
                <Range label="Full screen for" value={story.intro.hold} min={0} max={3} step={0.1} onChange={hold => setStory(s => ({ ...s, intro: { ...s.intro, hold } }))} />
                <Range label="Zoom out takes" value={story.intro.zoom} min={0.4} max={2.5} step={0.1} onChange={zoom => setStory(s => ({ ...s, intro: { ...s.intro, zoom } }))} />
              </div>}

              <div className="space-y-1.5">
                <span className="text-xs text-white/70">Project name and client</span>
                <Choice value={story.label.when} onChange={(when: LabelWhen) => setStory(s => ({ ...s, label: { ...s.label, when } }))}
                  options={[['off', 'Off'], ['start', 'At the start'], ['all', 'All the way']]} />
                {story.label.when !== 'off' && <>
                  <input value={story.label.title} placeholder="Project name" aria-label="Project name" onChange={e => setStory(s => ({ ...s, label: { ...s.label, title: e.target.value } }))} className={`${field} w-full`} />
                  <input value={story.label.client} placeholder="Client (optional)" aria-label="Client" onChange={e => setStory(s => ({ ...s, label: { ...s.label, client: e.target.value } }))} className={`${field} w-full`} />
                </>}
              </div>

              <Check checked={story.outro.on} onChange={on => setStory(s => ({ ...s, outro: { ...s.outro, on } }))}>Zoom into one tile at the end</Check>
              {story.outro.on && <div className="pl-5 space-y-2">
                <TileSelect value={story.outro.tile} count={n} onChange={tile => setStory(s => ({ ...s, outro: { ...s.outro, tile } }))} />
                <Range label="Zoom in takes" value={story.outro.zoom} min={0.4} max={2.5} step={0.1} onChange={zoom => setStory(s => ({ ...s, outro: { ...s.outro, zoom } }))} />
              </div>}

              <Check checked={story.card.on} onChange={on => setStory(s => ({ ...s, card: { ...s.card, on } }))}>End card</Check>
              {story.card.on && <div className="pl-5 space-y-2">
                <input value={story.card.big} placeholder="Big line" aria-label="End card big line" onChange={e => setStory(s => ({ ...s, card: { ...s.card, big: e.target.value } }))} className={`${field} w-full`} />
                <input value={story.card.small} placeholder="Small line" aria-label="End card small line" onChange={e => setStory(s => ({ ...s, card: { ...s.card, small: e.target.value } }))} className={`${field} w-full`} />
                <Check checked={story.card.logo} onChange={logo => setStory(s => ({ ...s, card: { ...s.card, logo } }))}>
                  Logo {story.card.logo && !logoUrl ? '(no logo in Style → Branding: the logo text is used)' : story.card.logo && logoUrl && !logoImg ? '(loading…)' : ''}
                </Check>
                <Range label="End card stays" value={story.card.length} min={1} max={6} step={0.25} onChange={length => setStory(s => ({ ...s, card: { ...s.card, length } }))} />
              </div>}

              <label className="block text-xs text-white/70">Heading font
                <select value={story.font} onChange={e => { const f = DISPLAY_FONTS.find(x => x.family === e.target.value)!; setStory(s => ({ ...s, font: f.family, weight: f.weight })); }} className={`${field} mt-1 w-full`}>
                  {DISPLAY_FONTS.map(f => <option key={f.family} value={f.family} className={opt}>{f.family}{homeStyle && displayFont(homeStyle).family === f.family ? ' (home page)' : ''}</option>)}
                </select>
              </label>
              <Swatches label="Label and end card colour" value={story.colours.bg} colours={colours} onChange={bg => setStory(s => ({ ...s, colours: { ...s.colours, bg } }))} />
              <Swatches label="Text colour" value={story.colours.ink} colours={colours} onChange={ink => setStory(s => ({ ...s, colours: { ...s.colours, ink } }))} />
              <Swatches label="Client and small line colour" value={story.colours.accent} colours={colours} onChange={accent => setStory(s => ({ ...s, colours: { ...s.colours, accent } }))} />

              <Check checked={story.loop} onChange={loop => setStory(s => ({ ...s, loop }))}>Loop: the last moment fades into the first frame, so the video plays round without a jump</Check>
            </Panel>
          )}
        </div>

        {/* ── Preview, timeline, export ── */}
        <div className="space-y-4 min-w-0">
          {error && <p role="alert" className="text-sm rounded-lg px-3 py-2 bg-red-500/10 text-red-300">{error}</p>}
          {!recipe.tiles.length ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-white/50 text-sm">
              Choose the films on the left, then press “Find the best moments”.
            </div>
          ) : <>
            <Player recipe={recipe} time={time} onTime={t => setNow(Math.round(t * 10) / 10)} playing={playing} onPlaying={setPlaying} safeZones={safeZones} extras={extras} look={look} />
            <p className="text-xs text-white/50">{n} tiles · {fmt(total)} long · {hint}</p>

            {/* Timeline */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <h3 className="text-white font-semibold text-sm">Tiles</h3>
              <p className="text-white/45 text-xs mt-1">Each row is one tile, left to right in time. Click a clip to change it.</p>
              <div className="mt-3 overflow-x-auto">
                <div className="relative space-y-1.5" style={{ minWidth: total * pxPerSecond + 90 }}>
                  <div className="absolute top-0 bottom-0 w-px bg-violet-300 z-10 pointer-events-none" style={{ left: 64 + now * pxPerSecond }} />
                  {recipe.tiles.slice(0, n).map((clips, k) => {
                    const cell = layout(recipe).cells[k];
                    const lead = cell ? cell.order * recipe.wave : 0;
                    return (
                      <div key={k} className="flex items-center gap-1">
                        <span className="w-14 flex-none text-[11px] text-white/50">Tile {k + 1}</span>
                        {clips.map((c, i) => (
                          <ClipBlock key={i} clip={c} width={Math.max(18, (c.length + (i === 0 ? lead : 0)) * pxPerSecond - 4)}
                            selected={selected?.tile === k && selected.index === i} onClick={() => showClip(k, i)} />
                        ))}
                        <button type="button" title="Add a clip to this tile" aria-label={`Add a clip to tile ${k + 1}`}
                          onClick={() => { const last = clips[clips.length - 1] ?? pool[0]; if (last) { editTile(k, c => [...c, { ...last }]); setSelected({ tile: k, index: clips.length }); } }}
                          className="w-7 h-12 flex-none grid place-items-center rounded-md bg-white/5 text-white/50 hover:text-white"><Plus className="w-3.5 h-3.5" /></button>
                      </div>
                    );
                  })}
                  {(story.intro.on || story.outro.on || story.card.on) && (
                    <div className="flex items-center gap-1">
                      <span className="w-14 flex-none text-[11px] text-white/50">Story</span>
                      <div className="relative h-8 flex-1">
                        {([
                          story.intro.on && ['Opening', 0, tl.introEnd],
                          story.outro.on && ['Zoom in', tl.grid, story.outro.zoom],
                          story.card.on && ['End card', tl.cardStart, story.card.length],
                        ].filter(Boolean) as [string, number, number][]).map(([label, at, len]) => (
                          <button key={label} type="button" onClick={() => seek(at + 0.05)} title={`${label}: ${len.toFixed(1)} s`}
                            className="absolute top-0 h-8 rounded-md bg-violet-500/25 border border-violet-400/40 text-[10px] text-violet-100 px-1 truncate hover:bg-violet-500/40"
                            style={{ left: at * pxPerSecond, width: Math.max(18, len * pxPerSecond - 4) }}>{label}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {sel && selected && (
                <div className="mt-4 rounded-xl border border-violet-400/30 bg-violet-500/5 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-white">Tile {selected.tile + 1}, clip {selected.index + 1}</p>
                    <div className="flex gap-1">
                      <button type="button" title="Earlier in this tile" aria-label="Move earlier" disabled={selected.index === 0}
                        onClick={() => { editTile(selected.tile, c => { [c[selected.index - 1], c[selected.index]] = [c[selected.index], c[selected.index - 1]]; return c; }); setSelected({ ...selected, index: selected.index - 1 }); }}
                        className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><ArrowLeft className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Later in this tile" aria-label="Move later" disabled={selected.index >= recipe.tiles[selected.tile].length - 1}
                        onClick={() => { editTile(selected.tile, c => { [c[selected.index + 1], c[selected.index]] = [c[selected.index], c[selected.index + 1]]; return c; }); setSelected({ ...selected, index: selected.index + 1 }); }}
                        className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><ArrowRight className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Copy this clip" aria-label="Copy this clip"
                        onClick={() => { editTile(selected.tile, c => { c.splice(selected.index + 1, 0, { ...sel }); return c; }); setSelected({ ...selected, index: selected.index + 1 }); }}
                        className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white"><Copy className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Remove this clip" aria-label="Remove this clip" disabled={recipe.tiles[selected.tile].length <= 1}
                        onClick={() => { editTile(selected.tile, c => c.filter((_, i) => i !== selected.index)); setSelected(null); }}
                        className="p-1.5 rounded bg-white/5 text-red-300/80 hover:text-red-300 disabled:opacity-30"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <label className="block text-xs text-white/70">Film
                    <select value={sel.video} onChange={e => { const v = e.target.value; needDuration(v); editClip({ video: v, start: 0 }); }} className={`${field} mt-1 w-full`}>
                      {videos.map((v, i) => <option key={v} value={v} className={opt}>{i === 0 ? 'Main video' : `Video ${i + 1}`}</option>)}
                    </select>
                  </label>
                  <Range label={`Starts at (film is ${durations[sel.video] ? fmt(durations[sel.video]) : '…'})`} value={sel.start} min={0}
                    max={Math.max(0, Math.round(((durations[sel.video] ?? sel.start + sel.length) - 0.2) * 4) / 4)} step={0.25}
                    onChange={start => { editClip({ start }); showClip(selected.tile, selected.index); }} />
                  <Range label="Length" value={sel.length} min={0.5} max={12} step={0.25} onChange={length => editClip({ length })} />
                  <button type="button" onClick={() => showClip(selected.tile, selected.index)} className="text-xs text-violet-300 hover:text-violet-200">Show this clip in the preview</button>
                </div>
              )}
            </section>

            {/* Export */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {exporting ? (
                  <button type="button" onClick={() => exporting.stop.abort()} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white bg-white/10">
                    <Square className="w-4 h-4" />Stop ({Math.round(exporting.p * 100)}%)
                  </button>
                ) : (
                  <button type="button" onClick={run} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600">
                    <Download className="w-4 h-4" />Make the MP4 ({FORMATS[recipe.format].w}×{FORMATS[recipe.format].h})
                  </button>
                )}
                <button type="button" onClick={cover} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white/80 border border-white/15 hover:text-white">
                  <ImageIcon className="w-4 h-4" />Save this frame as the cover image
                </button>
              </div>
              {exporting && <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-violet-500" style={{ width: `${exporting.p * 100}%` }} /></div>}
              {result && (
                <div className="space-y-2">
                  <video src={result.url} controls muted className="w-full max-h-[50vh] rounded-lg bg-black" />
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <a href={result.url} download={result.name} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white font-medium"><Download className="w-4 h-4" />Download {result.name}</a>
                    <span className="text-white/50 text-xs">{(result.size / 1e6).toFixed(1)} MB · made in {result.seconds.toFixed(0)} s</span>
                  </div>
                </div>
              )}
            </section>
          </>}
        </div>
      </div>
    </div>
  );
}
