// Admin → Social video: a project's films in a grid, ready to post. Moments are
// found automatically, then every clip, length and change can be adjusted.
// Everything is made in this browser; nothing is uploaded.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  ArrowLeft, ArrowRight, Check as CheckIcon, Cloud, Copy, Download, ExternalLink, Grid2x2, Music2, PenLine, Upload as UploadIcon, X, Image as ImageIcon, Loader2, Pause, Play, Plus, Sparkles, Square, Trash2,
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
import { thumbOf, useMomentFrame } from './frames';
import { FilmPicker } from './FilmPicker';
import { draftCaption, loadRecord, saveRecord, uploadToBunny, type Network, type Upload } from './socialStore';
import { musicFor, playFrom, readMusic, type Music } from './music';
import { projectId as supabaseProject, publicAnonKey } from '/utils/supabase/info';
import { useLogo } from '../../../context/LogoContext';
import { DISPLAY_FONTS, PALETTE, displayFont, fontUrl, hexOf, type HomeStyle, type PaletteKey } from '../../home/homeStyle';

type Source = 'all' | 'one';
type PickMode = 'best' | 'order';
interface Saved {
  recipe: Recipe; source: Source; video: string; pick: PickMode; clipLength: number; screens: number; pool: Clip[];
  /** Films left out of the automatic choice, and films that look like another one. */
  excluded?: string[]; twinOf?: Record<string, string>;
  savedAt?: string;
}
interface Made {
  format: Format; url: string; blob: Blob; size: number; seconds: number; name: string;
  upload?: { step: 'upload' | 'encode' | 'done' | 'error'; pct: number; message?: string; embedUrl?: string };
}

/** The same moments, screen after screen, laid out on another format's grid. */
function forFormat(r: Recipe, f: Format): Recipe {
  if (f === r.format) return r;
  const [cols, rows] = GRIDS[f];
  const screens = Math.max(1, ...r.tiles.map(c => c.length));
  const flat: Clip[] = [];
  for (let s2 = 0; s2 < screens; s2++) r.tiles.forEach(c => { if (c[s2]) flat.push(c[s2]); });
  return { ...r, format: f, cols, rows, tiles: draftTiles(flat, cols, rows, screens) };
}

/** Tiles per format that crop the films the least. */
const GRIDS: Record<Format, [number, number]> = { '16:9': [3, 3], '1:1': [2, 3], '4:5': [2, 4], '9:16': [2, 5] };
const field = 'bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-violet-400';
const opt = 'bg-[#1b1830]';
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

  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
      <div className="relative mx-auto" style={{ width: `min(100%, ${(W / H) * 58}vh)` }}>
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
  const [exporting, setExporting] = useState<{ p: number; stop: AbortController; label?: string } | null>(null);
  const [results, setResults] = useState<Made[]>([]);
  const setResult = (_: null) => setResults(rs => { rs.forEach(r => { if (!r.upload || r.upload.step === 'done' || r.upload.step === 'error') URL.revokeObjectURL(r.url); }); return rs.filter(r => r.upload && r.upload.step !== 'done' && r.upload.step !== 'error'); });
  const [excluded, setExcluded] = useState<string[]>([]);
  const [twinOf, setTwinOf] = useState<Record<string, string>>({});
  const [picker, setPicker] = useState(false);
  /** Middle of the best moment of every film looked at, for the film picker. */
  const [momentAt, setMomentAt] = useState<Record<string, number>>({});
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [server, setServer] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const loadedFor = useRef<string | null>(null);
  const openId = useRef<string | null>(null);
  const [music, setMusic] = useState<Music | null>(null);
  const [musicTrack, setMusicTrack] = useState<AudioBuffer | null>(null);
  const [caption, setCaption] = useState({ text: '', network: 'linkedin' as Network, language: 'en', instruction: '', busy: false, error: '', copied: false });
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

  // Each project's setup is kept on the server (and in this browser, so it opens at once).
  const apply = (s: Saved) => {
    setRecipe(s.recipe); setSource(s.source); setVideo(s.video); setPick(s.pick); setClipLength(s.clipLength); setScreens(s.screens);
    setPool(s.pool ?? []); setExcluded(s.excluded ?? []); setTwinOf(s.twinOf ?? {});
    if (s.source === 'all') setMomentAt(Object.fromEntries((s.pool ?? []).map(c => [c.video, c.start + c.length / 2])));
  };
  useEffect(() => {
    if (!project) return;
    const id = project.id;
    openId.current = id;
    setResults([]); setError(''); setNote(''); setSelected(null); setPlaying(false); setPicker(false); setUploads([]); setServer('');
    setCaption(c => ({ ...c, text: '', error: '' }));
    time.current = 0; loadedFor.current = null;
    let local: Saved | null = null;
    try { local = JSON.parse(localStorage.getItem(storeKey(id)) || 'null'); } catch { /* start fresh */ }
    if (local?.recipe?.tiles) apply(local);
    else {
      setRecipe({ ...DEFAULT_RECIPE, tiles: [] }); setSource(videos.length > 1 ? 'all' : 'one'); setVideo(videos[0] ?? ''); setPick('best'); setPool([]);
      setExcluded([]); setTwinOf({});
      setClipLength(videos.length > 1 ? 4 : 3); setScreens(videos.length > 1 ? 3 : 2);
    }
    loadRecord<Saved>(id).then(rec => {
      if (openId.current !== id) return;
      setUploads(rec?.uploads ?? []);
      const remote = rec?.setup;
      if (remote?.recipe?.tiles && (!local?.savedAt || (rec?.savedAt ?? '') > local.savedAt)) apply(remote);
      loadedFor.current = id;
    }).catch(() => { if (openId.current === id) { setServer('error'); loadedFor.current = id; } });
  }, [project?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!project || !recipe.tiles.length) return;
    const id = project.id;
    const s: Saved = { recipe, source, video, pick, clipLength, screens, pool, excluded, twinOf, savedAt: new Date().toISOString() };
    try { localStorage.setItem(storeKey(id), JSON.stringify(s)); } catch { /* full */ }
    if (loadedFor.current !== id) return;
    const t = setTimeout(() => {
      setServer('saving');
      saveRecord(id, { setup: s, uploads }).then(() => setServer('saved')).catch(() => setServer('error'));
    }, 1500);
    return () => clearTimeout(t);
  }, [project, recipe, source, video, pick, clipLength, screens, pool, excluded, twinOf, uploads]);

  // Music: made as long as the video, and played with the preview.
  useEffect(() => {
    if (!music) { setMusicTrack(null); return; }
    let live = true;
    musicFor(music, Math.max(0.5, timeline(recipe).total)).then(t => { if (live) setMusicTrack(t); }).catch(() => {});
    return () => { live = false; };
  }, [music, timeline(recipe).total]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing || !musicTrack) return;
    let stop = playFrom(musicTrack, time.current), last = time.current;
    const id = setInterval(() => {
      // The preview went back to the start: so does the music.
      if (time.current < last - 0.5) { stop(); stop = playFrom(musicTrack, time.current); }
      last = time.current;
    }, 100);
    return () => { clearInterval(id); stop(); };
  }, [playing, musicTrack]);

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

  const find = async (left = excluded) => {
    if (!project) return;
    const inUse = videos.filter(v => !left.includes(v));
    setError(''); setNote(''); setResult(null); setPlaying(false); time.current = 0;
    try {
      if (source === 'all') {
        if (!inUse.length) throw new Error('Every film is left out. Choose the films and put at least one back in use.');
        setFinding({ done: 0, total: inUse.length });
        const { moments, alike, twinOf: twins } = await momentsOfAll(inUse, clipLength, done => setFinding({ done, total: inUse.length }));
        if (!moments.length) throw new Error('No video of this project could be read.');
        setPool(moments);
        setMomentAt(m => ({ ...m, ...Object.fromEntries(moments.map(c => [c.video, c.start + c.length / 2])) }));
        setTwinOf(t => ({ ...Object.fromEntries(Object.entries(t).filter(([v]) => left.includes(v))), ...twins }));
        redraft({}, screens, moments);
        setNote(`${moments.length} videos looked at${left.length ? ` (${left.length} left out)` : ''}.${alike ? ` ${alike} look like another one (other language versions) and are used last.` : ''}`);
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

  const run = async (formats: Format[]) => {
    if (!project) return;
    const stop = new AbortController();
    setPlaying(false); setResult(null); setError(''); setExporting({ p: 0, stop });
    try {
      await document.fonts.load(`${story.weight} 80px "${story.font}"`).catch(() => {});
      for (const [i, f] of formats.entries()) {
        const r2 = forFormat(recipe, f);
        const track = music ? await musicFor(music, timeline(r2).total) : null;
        const r = await exportMp4(r2, { extras, music: track, signal: stop.signal, onProgress: p => setExporting(x => (x ? { ...x, p: (i + p) / formats.length, label: formats.length > 1 ? `${i + 1} of ${formats.length}` : undefined } : x)) });
        const name = `${project.slug || 'project'}-${f.replace(':', 'x')}.mp4`;
        setResults(rs => [...rs, { format: f, url: URL.createObjectURL(r.blob), blob: r.blob, size: r.size, seconds: r.seconds, name }]);
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError(`Export failed: ${e instanceof Error ? e.message : 'unknown error'}. Chrome or Edge on a computer is needed.`);
    } finally { setExporting(null); }
  };
  const upload = async (made: Made) => {
    if (!project) return;
    const mark = (u: Made['upload']) => setResults(rs => rs.map(r => (r.url === made.url ? { ...r, upload: u } : r)));
    mark({ step: 'upload', pct: 0 });
    try {
      const title = `${project.title} · social ${made.format}`;
      const { guid, embedUrl } = await uploadToBunny(made.blob, title, (step, pct) => mark({ step, pct }));
      mark({ step: 'done', pct: 1, embedUrl });
      setUploads(u => [{ guid, format: made.format, title, embedUrl, at: new Date().toISOString() }, ...u]);
      // Saved at once, even without other changes.
      saveRecord(project.id, { setup: { recipe, source, video, pick, clipLength, screens, pool, excluded, twinOf }, uploads: [{ guid, format: made.format, title, embedUrl, at: new Date().toISOString() }, ...uploads] }).catch(() => setServer('error'));
    } catch (e) {
      mark({ step: 'error', pct: 0, message: e instanceof Error ? e.message : 'Upload failed' });
    }
  };
  const writeCaption = async () => {
    if (!project) return;
    setCaption(c => ({ ...c, busy: true, error: '', copied: false }));
    try {
      const url = project.slug ? `https://www.fastoosh.com/projects/${project.slug}` : 'https://www.fastoosh.com';
      const text = await draftCaption(project, { language: caption.language, network: caption.network, url, instruction: caption.instruction });
      setCaption(c => ({ ...c, text, busy: false }));
    } catch (e) {
      setCaption(c => ({ ...c, busy: false, error: e instanceof Error ? e.message : 'Could not write the text' }));
    }
  };
  const pickMusic = async (file: File | undefined) => {
    if (!file) return;
    try { setMusic({ name: file.name, buffer: await readMusic(file), offset: 0, volume: 0.8, fadeOut: 1.5 }); }
    catch { setError('This music file could not be read. Try an MP3, M4A or WAV file.'); }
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
      {picker && (
        <FilmPicker recipe={recipe} videos={videos} excluded={excluded} twinOf={twinOf} moments={momentAt}
          onTiles={tiles => { setResult(null); setRecipe(r => ({ ...r, tiles: [...tiles, ...r.tiles.slice(tiles.length)] })); }}
          onExcluded={setExcluded} refilling={!!finding} onRefill={list => find(list ?? excluded)} onClose={() => setPicker(false)} />
      )}
      <div>
        <h2 className="text-2xl font-bold text-white">Social video</h2>
        <p className="text-white/45 text-sm mt-1 max-w-3xl">A project's films in a grid, ready to post on LinkedIn or Instagram. The best moments are found for you; then change any clip, its timing and the way tiles change. Made in this browser. Each project's setup is saved on the server; a video goes to Bunny only when you press Upload, and nothing is published.</p>
        {server === 'error' && <p className="text-xs text-amber-300 mt-1">The setup could not be saved on the server, so it is kept in this browser only. If this is new, paste the latest server code in Supabase.</p>}
        {server === 'saved' && <p className="text-xs text-emerald-300/80 mt-1 flex items-center gap-1"><CheckIcon className="w-3 h-3" />Saved on the server</p>}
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
            <button type="button" onClick={() => find()} disabled={!!finding}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600 disabled:opacity-60">
              {finding ? <><Loader2 className="w-4 h-4 animate-spin" />Looking at {finding.total > 1 ? `${finding.done} of ${finding.total} videos` : 'the film'}…</> : <><Sparkles className="w-4 h-4" />{pool.length ? 'Find the moments again' : 'Find the best moments'}</>}
            </button>
            {note && <p className="text-xs text-white/60">{note}</p>}
            {source === 'all' && recipe.tiles.length > 0 && (
              <button type="button" onClick={() => setPicker(true)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm text-white border border-violet-400/50 bg-violet-500/10 hover:bg-violet-500/20">
                <Grid2x2 className="w-4 h-4" />Choose the films per tile{excluded.length ? ` (${excluded.length} left out)` : ''}
              </button>
            )}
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

          {recipe.tiles.length > 0 && (
            <Panel title="5. Music (optional)" note="A file from this computer. It plays with the preview and goes in the MP4. It is not saved: pick it again next time. Use only music you have the rights to.">
              {!music ? (
                <label className="flex items-center justify-center gap-2 py-2 rounded-lg text-sm text-white/80 border border-dashed border-white/20 hover:text-white cursor-pointer">
                  <Music2 className="w-4 h-4" />Choose a music file
                  <input type="file" accept="audio/*" className="sr-only" onChange={e => { pickMusic(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              ) : <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-white truncate">{music.name} · {fmt(music.buffer.duration)}</span>
                  <button type="button" onClick={() => setMusic(null)} aria-label="Remove the music" className="p-1 rounded text-white/60 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                </div>
                <Range label="Start the song at" value={music.offset} min={0} max={Math.max(0, Math.floor(music.buffer.duration - 1))} step={0.5} onChange={offset => setMusic(m => m && { ...m, offset })} />
                <Range label="Volume" value={Math.round(music.volume * 100)} min={0} max={100} step={5} unit="%" onChange={v => setMusic(m => m && { ...m, volume: v / 100 })} />
                <Range label="Fade out at the end" value={music.fadeOut} min={0} max={4} step={0.25} onChange={fadeOut => setMusic(m => m && { ...m, fadeOut })} />
                {music.buffer.duration < music.offset + total && <p className="text-[11px] text-amber-200/80">The song is shorter than the video from this point: it starts again.</p>}
              </>}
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
                    <Square className="w-4 h-4" />Stop ({exporting.label ? `${exporting.label}, ` : ''}{Math.round(exporting.p * 100)}%)
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={() => run([recipe.format])} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600">
                      <Download className="w-4 h-4" />Make the MP4 ({FORMATS[recipe.format].w}×{FORMATS[recipe.format].h})
                    </button>
                    <button type="button" onClick={() => run([recipe.format, ...(Object.keys(FORMATS) as Format[]).filter(f => f !== recipe.format)])}
                      title="The same moments, laid out on each format's own grid"
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white border border-violet-400/50 hover:bg-violet-500/15">
                      <Download className="w-4 h-4" />Make all 4 formats
                    </button>
                  </>
                )}
                <button type="button" onClick={cover} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white/80 border border-white/15 hover:text-white">
                  <ImageIcon className="w-4 h-4" />Save this frame as the cover image
                </button>
              </div>
              {exporting && <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-violet-500" style={{ width: `${exporting.p * 100}%` }} /></div>}
              {results.length > 0 && (
                <div className={`grid gap-3 ${results.length > 1 ? 'md:grid-cols-2' : ''}`}>
                  {results.map(r => (
                    <div key={r.url} className="space-y-2 rounded-xl border border-white/10 p-2">
                      <video src={r.url} controls className="w-full max-h-[40vh] rounded-lg bg-black" />
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <a href={r.url} download={r.name} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium"><Download className="w-4 h-4" />Download {r.name}</a>
                        {!r.upload || r.upload.step === 'error' ? (
                          <button type="button" onClick={() => upload(r)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-white border border-white/20 hover:bg-white/10"><UploadIcon className="w-4 h-4" />Upload to Bunny</button>
                        ) : r.upload.step === 'done' ? (
                          <span className="flex items-center gap-1 text-xs text-emerald-300"><CheckIcon className="w-3.5 h-3.5" />On Bunny</span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-white/70"><Loader2 className="w-3.5 h-3.5 animate-spin" />{r.upload.step === 'upload' ? `Uploading ${Math.round(r.upload.pct * 100)}%` : `Bunny is encoding ${Math.round(r.upload.pct * 100)}%`}</span>
                        )}
                        <span className="text-white/50 text-xs">{(r.size / 1e6).toFixed(1)} MB · made in {r.seconds.toFixed(0)} s</span>
                      </div>
                      {r.upload?.step === 'error' && <p className="text-xs text-red-300">{r.upload.message}</p>}
                    </div>
                  ))}
                </div>
              )}
              {uploads.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <h4 className="text-xs font-semibold text-white flex items-center gap-1.5"><Cloud className="w-3.5 h-3.5" />Uploaded to Bunny for this project</h4>
                  {uploads.map(u => (
                    <div key={u.guid} className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                      <span className="text-white/90">{u.format}</span>
                      <span>{new Date(u.at).toLocaleString()}</span>
                      <a href={u.embedUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-violet-300 hover:text-violet-200"><ExternalLink className="w-3 h-3" />Open</a>
                      <button type="button" onClick={() => navigator.clipboard.writeText(u.embedUrl)} className="flex items-center gap-1 text-violet-300 hover:text-violet-200"><Copy className="w-3 h-3" />Copy the link</button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Post text */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <h3 className="text-white font-semibold text-sm flex items-center gap-1.5"><PenLine className="w-4 h-4" />Text for the post</h3>
              <p className="text-white/45 text-xs">A draft written by Gemini from this project's own fields (client, goal, approach, outcome…), with the link to the project page. Read it before posting.</p>
              <div className="flex flex-wrap items-center gap-2">
                <Choice value={caption.network} onChange={(network: Network) => setCaption(c => ({ ...c, network }))} options={[['linkedin', 'LinkedIn'], ['instagram', 'Instagram']]} />
                <Choice value={caption.language} onChange={(language: string) => setCaption(c => ({ ...c, language }))} options={[['en', 'English'], ['fr', 'French'], ['ar', 'Arabic']]} />
              </div>
              <input value={caption.instruction} onChange={e => setCaption(c => ({ ...c, instruction: e.target.value }))} placeholder="Anything to add? (optional, e.g. mention the launch in Casablanca)" className={`${field} w-full`} />
              <button type="button" onClick={writeCaption} disabled={caption.busy}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white bg-violet-600 disabled:opacity-60">
                {caption.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}{caption.text ? 'Write another draft' : 'Write a draft'}
              </button>
              {caption.error && <p role="alert" className="text-xs text-red-300">{caption.error}</p>}
              {caption.text && <>
                <textarea value={caption.text} dir={caption.language === 'ar' ? 'rtl' : 'ltr'} onChange={e => setCaption(c => ({ ...c, text: e.target.value, copied: false }))} rows={Math.min(16, caption.text.split('\n').length + 3)} className={`${field} w-full leading-relaxed`} />
                <button type="button" onClick={() => { navigator.clipboard.writeText(caption.text); setCaption(c => ({ ...c, copied: true })); }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-white border border-white/20 hover:bg-white/10">
                  {caption.copied ? <CheckIcon className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{caption.copied ? 'Copied' : 'Copy the text'}
                </button>
              </>}
            </section>
          </>}
        </div>
      </div>
    </div>
  );
}
