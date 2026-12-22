// Admin → Showreel: the best shots of chosen projects, cut on the beats of a
// song. Choose the films and the song; the shots are found and placed for you;
// then replace, move, lengthen or shorten any cut. Made in this browser.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check as CheckIcon, ChevronDown, ChevronRight, Cloud, Copy, Download, ExternalLink,
  Ban, Loader2, Minus, Music2, Pause, Play, Plus, Shuffle, Sparkles, Square, Star, Trash2, Upload as UploadIcon,
} from 'lucide-react';
import type { Project } from '../adminShared';
import { useLogo } from '../../../context/LogoContext';
import { DISPLAY_FONTS, displayFont, hexOf } from '../../home/homeStyle';
import { FORMATS, analyse, openVideo, type Analysis, type Format } from '../social/reel';
import { DEFAULT_STORY } from '../social/story';
import { useFilmFrame, useMomentFrame } from '../social/frames';
import { loadRecord, saveRecord, uploadToBunny, type Upload } from '../social/socialStore';
import { musicFor, playFrom, readMusic } from '../social/music';
import { fetchSong, listSongs, rememberBeats, saveSong, type SavedSong, type SongBeats } from '../social/songs';
import { block, isBlocked, isFavourite, loadShotPrefs, onPrefs, shotPrefs, toggleFavourite, unblock } from '../social/shotPrefs';
import {
  Check, Choice, Panel, Range, SHORTCUTS_HELP, Swatches, UndoRedo, brandColours, field, fmt, isDark, opt, useCanvasFont, useHistory, useHomeStyle,
  useLogoImage, useShortcuts, videosOf,
} from '../social/ui';
import { findBeats, withClicks, type Beats } from './beats';
import {
  bestStart, cutTimes, drawReel, exportReel, fill, grid, rankShots, reelFrames, reelLength,
  type Cut, type Pace, type Reel, type ReelExtras, type Shot,
} from './showreel';

const RECORD_ID = '__showreel';
const LOCAL_KEY = 'fastoosh_showreel';
interface Saved { reel: Reel; shots: Shot[]; savedAt?: string }
interface Made { format: Format; url: string; blob: Blob; size: number; seconds: number; name: string; upload?: { step: 'upload' | 'encode' | 'done' | 'error'; pct: number; message?: string } }

const DEFAULT_REEL: Reel = {
  format: '16:9', films: [], cuts: [], pace: 'music', length: 30, phrase: true, punch: true, flash: true,
  title: { on: true, text: `Showreel ${new Date().getFullYear()}` },
  story: { card: { ...DEFAULT_STORY.card }, colours: { ...DEFAULT_STORY.colours }, font: DEFAULT_STORY.font, weight: DEFAULT_STORY.weight },
};
const key = (c: { video: string; start: number }) => `${c.video}@${Math.round(c.start)}`;

// ── Small parts ──────────────────────────────────────────────────────────────

function FilmCheck({ video, on, label, onChange }: { video: string; on: boolean; label: string; onChange: (v: boolean) => void }) {
  const src = useFilmFrame(video);
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={on} title={label}
      className={`relative aspect-video rounded overflow-hidden border-2 bg-black ${on ? 'border-violet-400' : 'border-transparent opacity-60 hover:opacity-100'}`}>
      {src && <img src={src} alt={label} className="w-full h-full object-cover" />}
      {on && <span className="absolute top-0.5 right-0.5 w-4 h-4 grid place-items-center rounded-full bg-violet-600"><CheckIcon className="w-3 h-3 text-white" /></span>}
    </button>
  );
}

function ShotThumb({ video, start, length, className = '' }: { video: string; start: number; length: number; className?: string }) {
  const src = useMomentFrame({ video, start, length });
  return src ? <img src={src} alt="" className={`w-full h-full object-cover ${className}`} draggable={false} /> : null;
}

/** The song's loudness and its beats, under the cuts. */
function Wave({ reel, width, px }: { reel: Reel; width: number; px: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const total = reelLength(reel);
  useEffect(() => {
    const c = ref.current, s = reel.song;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    c.width = width; c.height = 40;
    ctx.clearRect(0, 0, width, 40);
    if (s) {
      ctx.fillStyle = 'rgba(167,139,250,.45)';
      for (let x = 0; x < width; x += 2) {
        const v = s.peaks[Math.floor((s.offset + x / px) * 20)] ?? 0;
        ctx.fillRect(x, 20 - v * 18, 1.5, Math.max(1, v * 36));
      }
    }
    const g = grid(reel);
    g.times.forEach((t, k) => {
      if (t > total) return;
      const bar = !!s && g.abs[k] >= 0 && (g.abs[k] - s.downbeat) % 4 === 0;
      ctx.fillStyle = bar ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.25)';
      ctx.fillRect(Math.round(t * px), bar ? 0 : 26, 1, bar ? 40 : 14);
    });
  }, [reel, width, px, total]);
  return <canvas ref={ref} className="block" style={{ width, height: 40 }} />;
}

// ── Preview ──────────────────────────────────────────────────────────────────

function Player({ reel, time, onTime, playing, onPlaying, extras, look, track }: {
  reel: Reel; time: React.MutableRefObject<number>; onTime: (t: number) => void; playing: boolean; onPlaying: (p: boolean) => void;
  extras: ReelExtras; look: string; track: AudioBuffer | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const total = reelLength(reel);
  const seekTo = useRef<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [scrub, setScrub] = useState(0);
  const { w: W, h: H } = FORMATS[reel.format];
  const k = JSON.stringify({ ...reel, song: reel.song && { ...reel.song, peaks: 0 } }) + look;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !total) return;
    let engine = reelFrames(reel, 960), stop = false, last = time.current, raf = 0, stopMusic: (() => void) | null = null;
    let clock = performance.now() - time.current * 1000;
    const music = (t: number) => { stopMusic?.(); stopMusic = playing && track ? playFrom(track, t) : null; };
    const render = async (t: number) => {
      if (t < last - 1e-3) { engine.close(); engine = reelFrames(reel, 960); }
      last = t;
      setBusy(true);
      const shown = await engine.advance(t).catch(() => ({ i: -1, img: null }));
      setBusy(false);
      if (stop) return;
      drawReel(ctx, reel, t, i => (i === shown.i ? shown.img : null), extras);
      time.current = t; setScrub(t); onTime(t);
    };
    const loop = async () => {
      if (stop) return;
      if (seekTo.current !== null) {
        const s = seekTo.current; seekTo.current = null; clock = performance.now() - s * 1000;
        engine.close(); engine = reelFrames(reel, 960); last = s; await render(s); music(s);
      } else if (playing) {
        let t = (performance.now() - clock) / 1000;
        if (t >= total) { t = 0; clock = performance.now(); music(0); }
        await render(t);
      }
      raf = requestAnimationFrame(loop);
    };
    render(Math.min(time.current, total - 1e-3)).then(() => {
      // Decoding can lag at the start: the clock starts once the first frame is there.
      clock = performance.now() - time.current * 1000;
      music(time.current);
      raf = requestAnimationFrame(loop);
    });
    return () => { stop = true; cancelAnimationFrame(raf); engine.close(); stopMusic?.(); };
  }, [k, playing, track]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = canvas.current;
    const hear = (e: Event) => { seekTo.current = (e as CustomEvent<number>).detail; };
    el?.addEventListener('seek', hear);
    return () => el?.removeEventListener('seek', hear);
  }, []);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
      <div className="relative mx-auto" style={{ width: `min(100%, ${(W / H) * 58}vh)` }}>
        <canvas ref={canvas} id="showreel-canvas" width={W} height={H} className="block w-full h-auto rounded-lg bg-black" />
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

export function ShowreelTab({ projects }: { projects: Project[] }) {
  const usable = useMemo(() => projects.filter(p => !p.hidden && videosOf(p).length), [projects]);
  // Which projects the list shows: by year and by category.
  const [year, setYear] = useState('all');
  const [kind, setKind] = useState('all');
  const kindsOf = (p: Project) => (p.categories?.length ? p.categories : [p.category]).filter(Boolean);
  const years = useMemo(() => [...new Set(usable.map(p => p.year).filter((y): y is number => !!y))].sort((a, b) => b - a), [usable]);
  const kinds = useMemo(() => [...new Set(usable.flatMap(kindsOf))].sort(), [usable]);
  const shown = useMemo(() => usable.filter(p =>
    (year === 'all' || (year === 'none' ? !p.year : String(p.year) === year)) &&
    (kind === 'all' || kindsOf(p).includes(kind))), [usable, year, kind]);
  /** Every film's name: the project, and which of its videos. */
  const names = useMemo(() => {
    const m = new Map<string, string>();
    usable.forEach(p => videosOf(p).forEach((v, i) => m.set(v, i === 0 ? p.title : `${p.title} · video ${i + 1}`)));
    return m;
  }, [usable]);

  const [reel, setReel] = useState<Reel>(DEFAULT_REEL);
  const [shots, setShots] = useState<Shot[]>([]);
  const [song, setSong] = useState<AudioBuffer | null>(null);
  const [track, setTrack] = useState<AudioBuffer | null>(null);
  const [reading, setReading] = useState('');
  const [finding, setFinding] = useState<{ done: number; total: number } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [exporting, setExporting] = useState<{ p: number; stop: AbortController; label?: string } | null>(null);
  const [results, setResults] = useState<Made[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [server, setServer] = useState<'' | 'saved' | 'error'>('');
  const loaded = useRef(false);
  const [history, setHistory] = useState(0);
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [songSave, setSongSave] = useState('');
  const [clicks, setClicks] = useState(false);
  const [preview, setPreview] = useState<AudioBuffer | null>(null);
  const [, setPrefsSeen] = useState(0);
  const [showBlocked, setShowBlocked] = useState(false);
  const analyses = useRef(new Map<string, Analysis>());
  const time = useRef(0);

  // Brand
  const homeStyle = useHomeStyle();
  const { logoDarkUrl, logoLightUrl, logoText } = useLogo();
  const fontReady = useCanvasFont(reel.story.font, reel.story.weight);
  const logoUrl = isDark(reel.story.colours.bg) ? logoDarkUrl || logoLightUrl : logoLightUrl || logoDarkUrl;
  const logoImg = useLogoImage(reel.story.card.on && reel.story.card.logo ? logoUrl : null);
  const extras = useMemo<ReelExtras>(() => ({ logo: logoImg, logoText }), [logoImg, logoText]);
  const look = `${fontReady}|${logoImg?.src ?? ''}`;
  const colours = useMemo(() => brandColours(homeStyle ?? {}), [homeStyle]);

  // Saved setup: this browser at once, then the server copy when newer.
  useEffect(() => {
    let local: Saved | null = null;
    try { local = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch { /* none */ }
    if (local?.reel) { setReel({ ...DEFAULT_REEL, ...local.reel }); setShots(local.shots ?? []); setHistory(h => h + 1); }
    loadRecord<Saved>(RECORD_ID).then(rec => {
      setUploads(rec?.uploads ?? []);
      if (rec?.setup?.reel && (!local?.savedAt || (rec.savedAt ?? '') > local.savedAt)) { setReel({ ...DEFAULT_REEL, ...rec.setup.reel }); setShots(rec.setup.shots ?? []); setHistory(h => h + 1); }
    }).catch(() => setServer('error')).finally(() => { loaded.current = true; });
    listSongs().then(setSongs).catch(() => {});
    loadShotPrefs();
    return onPrefs(() => setPrefsSeen(n => n + 1));
  }, []);
  // The song comes back from Bunny after a reload.
  useEffect(() => {
    const guid = reel.song?.guid;
    if (!guid || song) return;
    setReading(reel.song!.name);
    fetchSong(guid).then(setSong).catch(() => setError('The song could not be read from Bunny. Pick the file again.')).finally(() => setReading(''));
  }, [reel.song?.guid]); // eslint-disable-line react-hooks/exhaustive-deps
  const history$ = useHistory(reel, setReel, history);
  // A first visit takes the Style tab's colours and heading font.
  useEffect(() => {
    if (!homeStyle || localStorage.getItem(LOCAL_KEY)) return;
    const f = displayFont(homeStyle);
    setReel(r => ({ ...r, story: { ...r.story, font: f.family, weight: f.weight, colours: { bg: hexOf('@indigo', homeStyle), ink: '#ffffff', accent: hexOf('@sun', homeStyle) } } }));
  }, [homeStyle]);
  useEffect(() => {
    const s: Saved = { reel, shots: shots.slice(0, 300), savedAt: new Date().toISOString() };
    if (reel.films.length || reel.song) try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); } catch { /* full */ }
    if (!loaded.current) return;
    const t = setTimeout(() => { saveRecord(RECORD_ID, { setup: s, uploads }).then(() => setServer('saved')).catch(() => setServer('error')); }, 1500);
    return () => clearTimeout(t);
  }, [reel, shots, uploads]);

  // The song as long as the reel, for the preview and the file.
  const total = reelLength(reel);
  useEffect(() => {
    if (!song || !reel.song) { setTrack(null); return; }
    let live = true;
    const s = reel.song;
    musicFor({ name: s.name, buffer: song, offset: s.offset, volume: s.volume, fadeOut: s.fadeOut }, Math.max(0.5, total)).then(t => { if (live) setTrack(t); });
    return () => { live = false; };
  }, [song, reel.song?.offset, reel.song?.volume, reel.song?.fadeOut, total]); // eslint-disable-line react-hooks/exhaustive-deps
  // The preview can add a click on every beat; the file never has them.
  useEffect(() => {
    if (!track || !clicks || !reel.song) { setPreview(track); return; }
    const g = grid(reel);
    setPreview(withClicks(track, g.times.map((t, k) => ({ t, bar: g.abs[k] >= 0 && (g.abs[k] - reel.song!.downbeat) % 4 === 0 })).filter(x => x.t < track.duration)));
  }, [track, clicks, reel.song?.downbeat, reel.song?.beats]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (f: (r: Reel) => Reel, refill = false) => {
    setResults([]);
    setReel(r => {
      const next = f(r);
      return refill && next.cuts.length ? { ...next, cuts: fill(next, shots, analyses.current, r.cuts) } : next;
    });
  };
  const setCuts = (cuts: Cut[]) => { setResults([]); setReel(r => ({ ...r, cuts })); };
  const seek = (t: number) => { setPlaying(false); document.getElementById('showreel-canvas')?.dispatchEvent(new CustomEvent('seek', { detail: t })); };

  // ── Song ──
  const lite = (b: Beats | SongBeats): SongBeats => ({ bpm: b.bpm, beats: b.beats, downbeat: b.downbeat, energy: b.energy, peaks: b.peaks });
  /** Uses a song: its beats, and the bar where it gets going. */
  const applySong = (name: string, duration: number, b: SongBeats, guid?: string) => {
    const bars = b.beats.filter((_, j) => (j - b.downbeat) % 4 === 0 && j >= b.downbeat);
    // Start where the song gets going: the first bar with loud music after it.
    const loudBar = bars.find(t => {
      const j = b.beats.indexOf(t);
      const e = b.energy.slice(j, j + 8);
      return e.length === 8 && e.reduce((x, y) => x + y, 0) / 8 >= 0.5;
    });
    change(r => ({ ...r, song: { name, duration, ...lite(b), guid, offset: Math.round((loudBar ?? bars[0] ?? 0) * 1000) / 1000, volume: 0.9, fadeOut: 1.5 } }), true);
  };
  const pickSaved = async (guid: string) => {
    const saved = songs.find(x => x.guid === guid);
    if (!saved) return;
    setError(''); setSong(null);
    if (saved.beats) applySong(saved.name, saved.duration, saved.beats, guid);
    setReading(saved.name);
    try {
      const buffer = await fetchSong(guid);
      setSong(buffer);
      if (!saved.beats) {
        const b = lite(await findBeats(buffer));
        applySong(saved.name, buffer.duration, b, guid);
        rememberBeats(guid, b).catch(() => {});
      }
    } catch { setError('The song could not be read from Bunny.'); }
    finally { setReading(''); }
  };
  /** Changes the beats (a fix) and keeps them with the song on Bunny. */
  const fixBeats = (f: (s: NonNullable<Reel['song']>) => NonNullable<Reel['song']>) => {
    const fixed = reel.song && f(reel.song);
    if (!fixed) return;
    // The reel still starts on a bar: the nearest one in the fixed beats.
    const bars2 = fixed.beats.filter((_, j) => j >= fixed.downbeat && (j - fixed.downbeat) % 4 === 0);
    const near = bars2.reduce((a, b) => (Math.abs(b - fixed.offset) < Math.abs(a - fixed.offset) ? b : a), bars2[0] ?? 0);
    const next = { ...fixed, offset: Math.round(near * 1000) / 1000 };
    change(r => ({ ...r, song: next }), true);
    if (next.guid) rememberBeats(next.guid, lite(next)).then(setSongs).catch(() => {});
  };
  const retempo = async (bpm: number) => {
    if (!song || !reel.song) return;
    setReading(reel.song.name);
    const b = await findBeats(song, { bpm });
    setReading('');
    fixBeats(s => ({ ...s, ...lite(b) }));
  };
  const pickSong = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setReading(file.name);
    try {
      const buffer = await readMusic(file);
      // The same song again (after a reload): keep its beats and where it starts.
      if (reel.song && reel.song.name === file.name && Math.abs(reel.song.duration - buffer.duration) < 0.5) { setSong(buffer); return; }
      const b = await findBeats(buffer);
      setSong(buffer);
      applySong(file.name, b.duration, lite(b));
      // Kept on Bunny, so it comes back on any computer.
      setSongSave('Saving the song to Bunny…');
      saveSong(buffer, file.name, lite(b), (step, pct) => setSongSave(step === 'upload' ? `Saving the song to Bunny… ${Math.round(pct * 100)}%` : 'Bunny is processing the song…'))
        .then(saved => {
          setSongSave('');
          setSongs(l => [saved, ...l.filter(x => x.guid !== saved.guid)]);
          setReel(r => (r.song && r.song.name === file.name ? { ...r, song: { ...r.song, guid: saved.guid } } : r));
        })
        .catch(() => setSongSave('The song could not be saved to Bunny: it works here, but pick the file again after a reload.'));
    } catch {
      setError('This music file could not be read. Try an MP3, M4A or WAV file.');
    } finally { setReading(''); }
  };
  const bars = reel.song ? reel.song.beats.filter((_, j) => j >= reel.song!.downbeat && (j - reel.song!.downbeat) % 4 === 0) : [];
  const barIndex = reel.song ? Math.max(0, bars.findIndex(t => Math.abs(t - reel.song!.offset) < 0.02)) : 0;

  // ── Films ──
  const toggleFilm = (v: string, on: boolean) => change(r => ({ ...r, films: on ? [...new Set([...r.films, v])] : r.films.filter(x => x !== v) }));
  const toggleProject = (p: Project) => {
    const vs = videosOf(p);
    const any = vs.some(v => reel.films.includes(v));
    change(r => ({ ...r, films: any ? r.films.filter(v => !vs.includes(v)) : [...r.films, vs[0]] }));
  };

  // ── Shots ──
  const findShots = async () => {
    if (!reel.films.length) { setError('Choose at least one film.'); return; }
    setError(''); setNote(''); setPlaying(false); setSelected(null); time.current = 0;
    setFinding({ done: 0, total: reel.films.length });
    let done = 0, failed = 0;
    const found = await Promise.all(reel.films.map(v => analyse(v)
      .then(a => { analyses.current.set(v, a); return a; })
      .catch(() => { failed++; return null; })
      .finally(() => setFinding({ done: ++done, total: reel.films.length }))));
    setFinding(null);
    const list = found.filter((a): a is Analysis => !!a);
    if (!list.length) { setError('None of these films could be read.'); return; }
    const ranked = rankShots(list);
    setShots(ranked);
    const next = { ...reel, cuts: [] };
    const cuts = fill(next, ranked, analyses.current, []);
    setResults([]);
    setReel({ ...next, cuts });
    setNote(`${ranked.length} different shots in ${list.length} films${failed ? ` (${failed} could not be read)` : ''}. The best ${cuts.length} are used.`);
  };
  /** Analyses of a film, for the best part of a shot (after a reload they are looked at again). */
  const analysisOf = async (v: string) => analyses.current.get(v) ?? analyse(v).then(a => { analyses.current.set(v, a); return a; });

  const times = cutTimes(reel);
  const inUse = new Set(reel.cuts.map(key));
  const suggestions = shots.filter(s => !inUse.has(key(s)) && !isBlocked(s.video, s.start, s.end));
  const selRange = (i: number) => ({ video: reel.cuts[i].video, start: reel.cuts[i].start, end: reel.cuts[i].start + (times.cuts[i] ? times.cuts[i].to - times.cuts[i].from : 1) });
  const never = async (i: number) => {
    const m = selRange(i);
    block(m).catch(() => setError('Could not save on the server: the shot is left out on this computer only.'));
    const next = suggestions.find(s => !(s.video === m.video && s.start < m.end && s.end > m.start));
    if (next) await replace(i, next);
  };
  const sel = selected !== null ? reel.cuts[selected] : undefined;
  const selTime = selected !== null ? times.cuts[selected] : undefined;
  useEffect(() => {
    if (sel && durations[sel.video] === undefined) openVideo(sel.video, 320).then(x => setDurations(d => ({ ...d, [sel.video]: x.duration }))).catch(() => {});
  }, [sel?.video]); // eslint-disable-line react-hooks/exhaustive-deps

  const editCut = (i: number, patch: Partial<Cut>) => setCuts(reel.cuts.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const replace = async (i: number, s: Shot) => {
    const d = times.cuts[i] ? times.cuts[i].to - times.cuts[i].from : 1;
    const a = await analysisOf(s.video).catch(() => undefined);
    editCut(i, { video: s.video, start: bestStart(a, s, d), focus: 0.5 });
  };
  /** Moves the picture of cut i to place j; the rhythm stays where it is. */
  const move = (i: number, j: number) => {
    if (i === j || j < 0 || j >= reel.cuts.length) return;
    const pictures = reel.cuts.map(({ beats: _b, ...rest }) => rest);
    const [p] = pictures.splice(i, 1);
    pictures.splice(j, 0, p);
    setCuts(pictures.map((p2, k) => ({ ...p2, beats: reel.cuts[k].beats })));
    setSelected(j);
  };
  const showCut = (i: number) => { setSelected(i); if (times.cuts[i]) seek(times.cuts[i].from + 0.02); };
  const removeCut = (i: number) => { if (reel.cuts.length <= 1) return; setCuts(reel.cuts.filter((_, k) => k !== i)); setSelected(null); };
  useShortcuts({
    ' ': () => setPlaying(p => !p),
    ArrowLeft: () => reel.cuts.length && showCut(selected === null ? 0 : Math.max(0, selected - 1)),
    ArrowRight: () => reel.cuts.length && showCut(selected === null ? 0 : Math.min(reel.cuts.length - 1, selected + 1)),
    Delete: () => selected !== null && removeCut(selected),
    Backspace: () => selected !== null && removeCut(selected),
    '+': () => selected !== null && reel.cuts[selected].beats < 16 && editCut(selected, { beats: reel.cuts[selected].beats + 1 }),
    '=': () => selected !== null && reel.cuts[selected].beats < 16 && editCut(selected, { beats: reel.cuts[selected].beats + 1 }),
    '-': () => selected !== null && reel.cuts[selected].beats > 1 && editCut(selected, { beats: reel.cuts[selected].beats - 1 }),
    'mod+z': history$.undo, 'mod+shift+z': history$.redo, 'mod+y': history$.redo,
  });

  // ── Export ──
  const run = async (formats: Format[]) => {
    const stop = new AbortController();
    setPlaying(false); setResults([]); setError(''); setExporting({ p: 0, stop });
    try {
      await document.fonts.load(`${reel.story.weight} 80px "${reel.story.font}"`).catch(() => {});
      for (const [i, f] of formats.entries()) {
        const r2 = { ...reel, format: f };
        const r = await exportReel(r2, { extras, music: track, signal: stop.signal, onProgress: p => setExporting(x => (x ? { ...x, p: (i + p) / formats.length, label: formats.length > 1 ? `${i + 1} of ${formats.length}` : undefined } : x)) });
        const name = `fastoosh-showreel-${f.replace(':', 'x')}.mp4`;
        setResults(rs => [...rs, { format: f, url: URL.createObjectURL(r.blob), blob: r.blob, size: r.size, seconds: r.seconds, name }]);
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError(`Export failed: ${e instanceof Error ? e.message : 'unknown error'}. Chrome or Edge on a computer is needed.`);
    } finally { setExporting(null); }
  };
  const upload = async (made: Made) => {
    const mark = (u: Made['upload']) => setResults(rs => rs.map(r => (r.url === made.url ? { ...r, upload: u } : r)));
    mark({ step: 'upload', pct: 0 });
    try {
      const title = `Fastoosh showreel · ${made.format}`;
      const { guid, embedUrl } = await uploadToBunny(made.blob, title, (step, pct) => mark({ step, pct }));
      mark({ step: 'done', pct: 1 });
      setUploads(u => [{ guid, format: made.format, title, embedUrl, at: new Date().toISOString() }, ...u]);
    } catch (e) {
      mark({ step: 'error', pct: 0, message: e instanceof Error ? e.message : 'Upload failed' });
    }
  };

  const px = 48;
  const width = Math.max(200, Math.ceil(total * px) + 20);
  const story = reel.story;
  const setStory = (f: (s: Reel['story']) => Reel['story'], refill = false) => change(r => ({ ...r, story: f(r.story) }), refill);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Showreel</h2>
        <p className="text-white/45 text-sm mt-1 max-w-3xl">The best shots of the projects you choose, cut on the beats of a song. Choose the films and the song, find the shots, then replace, move or retime any cut. Made in this browser; the setup is saved on the server, and a video goes to Bunny only when you press Upload.</p>
        {server === 'error' && <p className="text-xs text-amber-300 mt-1">The setup could not be saved on the server, so it is kept in this browser only.</p>}
        {server === 'saved' && <p className="text-xs text-emerald-300/80 mt-1 flex items-center gap-1"><CheckIcon className="w-3 h-3" />Saved on the server</p>}
      </div>

      <div className="grid gap-5 xl:grid-cols-[23rem_minmax(0,1fr)] items-start">
        {/* ── Settings ── */}
        <div className="space-y-4">
          <Panel title="1. Song" note="The cuts follow its beats. A new file is also kept on Bunny, so it comes back after a reload and on other computers. Use only music you have the rights to.">
            <label className="flex items-center justify-center gap-2 py-2 rounded-lg text-sm text-white/80 border border-dashed border-white/20 hover:text-white cursor-pointer">
              {reading ? <><Loader2 className="w-4 h-4 animate-spin" />Listening to {reading}…</> : <><Music2 className="w-4 h-4" />{reel.song ? (song ? 'Choose another song' : `Pick “${reel.song.name}” again`) : 'Choose a song'}</>}
              <input type="file" accept="audio/*" className="sr-only" onChange={e => { pickSong(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {songs.length > 0 && (
              <select value={reel.song?.guid && songs.some(x => x.guid === reel.song!.guid) ? reel.song.guid : ''} onChange={e => e.target.value && pickSaved(e.target.value)} className={`${field} w-full`} aria-label="Songs on Bunny">
                <option value="" className={opt}>Songs on Bunny ({songs.length})…</option>
                {songs.map(x => <option key={x.guid} value={x.guid} className={opt}>{x.name} · {fmt(x.duration)}{x.beats ? ` · ${x.beats.bpm} BPM` : ''}</option>)}
              </select>
            )}
            {songSave && <p className="text-[11px] text-white/60">{songSave}</p>}
            {reel.song && <>
              <p className="text-xs text-white/70">{reel.song.name} · {fmt(reel.song.duration)} · <span className="text-white">{reel.song.bpm} BPM</span> · {reel.song.beats.length} beats{!song && <span className="text-amber-200/80"> · not loaded</span>}</p>
              {bars.length > 1 && (
                <Range label={`Starts at bar ${barIndex + 1} (${fmt(reel.song.offset)})`} value={barIndex} min={0} max={bars.length - 1} step={1} unit=""
                  onChange={b => change(r => ({ ...r, song: r.song && { ...r.song, offset: Math.round(bars[b] * 1000) / 1000 } }), true)} />
              )}
              <Range label="Volume" value={Math.round(reel.song.volume * 100)} min={0} max={100} step={5} unit="%" onChange={v => change(r => ({ ...r, song: r.song && { ...r.song, volume: v / 100 } }))} />
              <Range label="Fade out at the end" value={reel.song.fadeOut} min={0} max={4} step={0.25} onChange={fadeOut => change(r => ({ ...r, song: r.song && { ...r.song, fadeOut } }))} />
              <details className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                <summary className="text-xs text-white/70 cursor-pointer">Beats not right?</summary>
                <div className="mt-2 space-y-2">
                  <Check checked={clicks} onChange={setClicks}>Hear a click on every beat in the preview (higher on each bar)</Check>
                  <div className="flex flex-wrap gap-1">
                    {[
                      ['Half tempo', () => retempo(reel.song!.bpm / 2), !song],
                      ['Double tempo', () => retempo(reel.song!.bpm * 2), !song],
                      ['Bars start a beat later', () => fixBeats(s => ({ ...s, downbeat: (s.downbeat + 1) % 4, offset: s.beats.find(b => b > s.offset + 0.05) ?? s.offset })), false],
                      ['Beats 20 ms earlier', () => fixBeats(s => ({ ...s, offset: s.offset - 0.02, beats: s.beats.map(b => Math.max(0, b - 0.02)) })), false],
                      ['Beats 20 ms later', () => fixBeats(s => ({ ...s, offset: s.offset + 0.02, beats: s.beats.map(b => b + 0.02) })), false],
                    ].map(([label, run, off]) => (
                      <button key={label as string} type="button" disabled={off as boolean} onClick={run as () => void}
                        className="px-2 py-1 rounded-md text-[11px] bg-white/5 text-white/75 hover:text-white disabled:opacity-40">{label as string}</button>
                    ))}
                  </div>
                  <p className="text-[11px] text-white/45">Half and double tempo listen to the song again{song ? '' : ' (load the song first)'}. Fixes are kept with the song.</p>
                </div>
              </details>
            </>}
          </Panel>

          <Panel title="2. Films" note="Tick a project for its main video; open it to choose its other films.">
            <div className="flex flex-wrap gap-2">
              <select value={year} onChange={e => setYear(e.target.value)} aria-label="Year" className={field}>
                <option value="all">All years</option>
                {years.map(y => <option key={y} value={String(y)}>{y}</option>)}
                {usable.some(p => !p.year) && <option value="none">No year</option>}
              </select>
              <select value={kind} onChange={e => setKind(e.target.value)} aria-label="Category" className={field}>
                <option value="all">All categories</option>
                {kinds.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            {(() => {
              const inList = new Set(shown.flatMap(videosOf));
              const outside = reel.films.filter(v => !inList.has(v)).length;
              return outside > 0 && (year !== 'all' || kind !== 'all') && (
                <p className="text-[11px] text-amber-200/80">{outside} chosen {outside === 1 ? 'film is' : 'films are'} from projects not in this list.{' '}
                  <button type="button" onClick={() => change(r => ({ ...r, films: r.films.filter(v => inList.has(v)) }))} className="underline hover:text-amber-100">Remove {outside === 1 ? 'it' : 'them'}</button>
                </p>
              );
            })()}
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" disabled={!shown.length} onClick={() => change(r => ({ ...r, films: [...new Set([...r.films, ...shown.map(p => videosOf(p)[0])])] }))} className="text-xs text-violet-300 hover:text-violet-200 disabled:opacity-40">{shown.length === usable.length ? 'Main video of every project' : `Main video of these ${shown.length} projects`}</button>
              <button type="button" onClick={() => change(r => ({ ...r, films: [] }))} className="text-xs text-white/50 hover:text-white">Clear</button>
              <span className="text-white/50 ml-auto">{reel.films.length} films chosen</span>
            </div>
            <div className="max-h-80 overflow-y-auto pr-1 space-y-1">
              {!shown.length && <p className="text-xs text-white/50 px-2 py-1.5">No project matches.</p>}
              {shown.map(p => {
                const vs = videosOf(p), count = vs.filter(v => reel.films.includes(v)).length;
                return (
                  <div key={p.id} className="rounded-lg bg-white/[0.03]">
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <input type="checkbox" checked={count > 0} onChange={() => toggleProject(p)} className="accent-violet-500" aria-label={p.title} />
                      <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className="flex-1 flex items-center gap-1 text-left text-xs text-white/85 min-w-0">
                        {open === p.id ? <ChevronDown className="w-3.5 h-3.5 flex-none" /> : <ChevronRight className="w-3.5 h-3.5 flex-none" />}
                        <span className="truncate">{p.title}</span>
                        {p.year ? <span className="flex-none text-white/35">{p.year}</span> : null}
                        <span className="ml-auto flex-none text-white/40">{count ? `${count} of ` : ''}{vs.length}</span>
                      </button>
                    </div>
                    {open === p.id && (
                      <div className="grid grid-cols-4 gap-1 px-2 pb-2">
                        {vs.map((v, i) => <FilmCheck key={v} video={v} on={reel.films.includes(v)} label={i === 0 ? 'Main video' : `Video ${i + 1}`} onChange={on => toggleFilm(v, on)} />)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={findShots} disabled={!!finding || !reel.films.length}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600 disabled:opacity-50">
              {finding ? <><Loader2 className="w-4 h-4 animate-spin" />Looking at {finding.done} of {finding.total} films…</> : <><Sparkles className="w-4 h-4" />{reel.cuts.length ? 'Find the best shots again' : 'Find the best shots'}</>}
            </button>
            {!reel.song && reel.films.length > 0 && <p className="text-[11px] text-amber-200/80">Without a song the cuts follow 120 BPM.</p>}
            {note && <p className="text-xs text-white/60">{note}</p>}
            {shotPrefs().blocked.length > 0 && (
              <div className="text-xs">
                <button type="button" onClick={() => setShowBlocked(v => !v)} className="text-white/60 hover:text-white">{shotPrefs().blocked.length} shot{shotPrefs().blocked.length > 1 ? 's' : ''} never used {showBlocked ? '▴' : '▾'}</button>
                {showBlocked && (
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {shotPrefs().blocked.map((m, i) => (
                      <div key={i} className="space-y-0.5">
                        <div className="aspect-video rounded overflow-hidden bg-black"><ShotThumb video={m.video} start={m.start} length={m.end - m.start} /></div>
                        <button type="button" onClick={() => unblock(m)} className="text-[10px] text-violet-300 hover:text-violet-200">Use again</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Panel>

          <Panel title="3. Rhythm and format">
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(FORMATS) as Format[]).map(f => (
                <button key={f} type="button" aria-pressed={reel.format === f} onClick={() => change(r => ({ ...r, format: f }))}
                  className={`text-left rounded-lg px-2.5 py-2 border ${reel.format === f ? 'border-violet-400 bg-violet-600/20' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                  <span className="block text-sm text-white">{FORMATS[f].label}</span>
                  <span className="block text-[11px] text-white/45">{FORMATS[f].w}×{FORMATS[f].h}</span>
                </button>
              ))}
            </div>
            <Range label={`Length (now ${fmt(total)})`} value={reel.length} min={10} max={120} step={5} onChange={length => change(r => ({ ...r, length }), true)} />
            <Check checked={!!reel.phrase} onChange={phrase => change(r => ({ ...r, phrase }), true)}>End with the song: the cuts stop at the end of a 4-bar phrase and the end card lasts whole bars</Check>
            <div className="space-y-1.5">
              <span className="text-xs text-white/70">Cut every</span>
              <Choice value={reel.pace} onChange={(pace: Pace) => change(r => ({ ...r, pace }), true)}
                options={[['music', 'Follow the music'], ['1', 'Beat'], ['2', '2 beats'], ['4', 'Bar']]} />
              {reel.pace === 'music' && <p className="text-[11px] text-white/45">Quick cuts where the song is loud, longer ones on the bars where it is quiet.</p>}
            </div>
            <Check checked={reel.punch} onChange={punch => change(r => ({ ...r, punch }))}>Small zoom on each cut</Check>
            <Check checked={reel.flash} onChange={flash => change(r => ({ ...r, flash }))}>White flash on cuts that start a bar</Check>
          </Panel>

          <Panel title="4. Words and end card" note="Font and colours start from the Style tab.">
            <Check checked={reel.title.on} onChange={on => change(r => ({ ...r, title: { ...r.title, on } }))}>Words over the first bar</Check>
            {reel.title.on && <input value={reel.title.text} aria-label="Opening words" onChange={e => change(r => ({ ...r, title: { ...r.title, text: e.target.value } }))} className={`${field} w-full`} />}
            <Check checked={story.card.on} onChange={on => setStory(s => ({ ...s, card: { ...s.card, on } }), true)}>End card</Check>
            {story.card.on && <div className="pl-5 space-y-2">
              <input value={story.card.big} aria-label="End card big line" onChange={e => setStory(s => ({ ...s, card: { ...s.card, big: e.target.value } }))} className={`${field} w-full`} />
              <input value={story.card.small} aria-label="End card small line" onChange={e => setStory(s => ({ ...s, card: { ...s.card, small: e.target.value } }))} className={`${field} w-full`} />
              <Check checked={story.card.logo} onChange={logo => setStory(s => ({ ...s, card: { ...s.card, logo } }))}>Logo</Check>
              <Range label="End card stays" value={story.card.length} min={1} max={6} step={0.25} onChange={length => setStory(s => ({ ...s, card: { ...s.card, length } }), true)} />
            </div>}
            <label className="block text-xs text-white/70">Font
              <select value={story.font} onChange={e => { const f = DISPLAY_FONTS.find(x => x.family === e.target.value)!; setStory(s => ({ ...s, font: f.family, weight: f.weight })); }} className={`${field} mt-1 w-full`}>
                {DISPLAY_FONTS.map(f => <option key={f.family} value={f.family} className={opt}>{f.family}</option>)}
              </select>
            </label>
            <Swatches label="End card colour" value={story.colours.bg} colours={colours} onChange={bg => setStory(s => ({ ...s, colours: { ...s.colours, bg } }))} />
            <Swatches label="Text colour" value={story.colours.ink} colours={colours} onChange={ink => setStory(s => ({ ...s, colours: { ...s.colours, ink } }))} />
            <Swatches label="Small line colour" value={story.colours.accent} colours={colours} onChange={accent => setStory(s => ({ ...s, colours: { ...s.colours, accent } }))} />
          </Panel>
        </div>

        {/* ── Preview, timeline, export ── */}
        <div className="space-y-4 min-w-0">
          {error && <p role="alert" className="text-sm rounded-lg px-3 py-2 bg-red-500/10 text-red-300">{error}</p>}
          {!reel.cuts.length ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-white/50 text-sm">
              Choose a song and the films on the left, then press “Find the best shots”.
            </div>
          ) : <>
            <Player reel={reel} time={time} onTime={t => setNow(Math.round(t * 20) / 20)} playing={playing} onPlaying={setPlaying} extras={extras} look={look} track={preview} />
            <p className="text-xs text-white/50">{reel.cuts.length} cuts · {fmt(total)} long{reel.song ? ` · ${reel.song.bpm} BPM` : ''}{reel.song && !song ? ' · pick the song again to hear it and to put it in the file' : ''}</p>

            {/* Timeline */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-white font-semibold text-sm">Cuts</h3>
                <UndoRedo {...history$} />
              </div>
              <p className="text-white/35 text-[11px] mt-1">{SHORTCUTS_HELP} · + − beats</p>
              <p className="text-white/45 text-xs mt-1">Long lines are bars, short ones beats. Click a cut to change it; drag it onto another place to move its picture (the rhythm stays).</p>
              <div className="mt-3 overflow-x-auto">
                <div className="relative" style={{ width }}>
                  <div className="absolute top-0 bottom-0 w-px bg-violet-300 z-10 pointer-events-none" style={{ left: now * px }} />
                  <div className="relative h-16">
                    {reel.cuts.map((c, i) => {
                      const t = times.cuts[i];
                      return (
                        <button key={i} type="button" draggable onClick={() => showCut(i)}
                          onDragStart={e => e.dataTransfer.setData('text/x-cut', String(i))}
                          onDragOver={e => e.preventDefault()}
                          onDrop={e => { e.preventDefault(); const from = e.dataTransfer.getData('text/x-cut'); if (from !== '') move(Number(from), i); }}
                          title={`${names.get(c.video) ?? 'Film'} · ${c.beats} beat${c.beats > 1 ? 's' : ''}`}
                          className={`absolute top-0 h-16 overflow-hidden rounded-md border-2 bg-black ${selected === i ? 'border-violet-400 z-[5]' : 'border-black/60 hover:border-white/50'}`}
                          style={{ left: t.from * px, width: Math.max(8, (t.to - t.from) * px - 1) }}>
                          <ShotThumb video={c.video} start={c.start} length={t.to - t.from} className="opacity-85" />
                          <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-[9px] text-white px-0.5 truncate">{c.beats}</span>
                        </button>
                      );
                    })}
                    {story.card.on && times.cuts.length > 0 && (
                      <button type="button" onClick={() => seek(times.cuts[times.cuts.length - 1].to + 0.1)}
                        className="absolute top-0 h-16 rounded-md bg-violet-500/25 border border-violet-400/40 text-[10px] text-violet-100 px-1"
                        style={{ left: times.cuts[times.cuts.length - 1].to * px, width: story.card.length * px - 2 }}>End card</button>
                    )}
                  </div>
                  <div className="mt-1"><Wave reel={reel} width={width} px={px} /></div>
                </div>
              </div>

              {sel && selected !== null && selTime && (
                <div className="mt-4 rounded-xl border border-violet-400/30 bg-violet-500/5 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-white">Cut {selected + 1} · {names.get(sel.video) ?? 'Film'} <span className="text-white/50">· {fmt(selTime.from)}–{fmt(selTime.to)}</span></p>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" title="One beat shorter" aria-label="One beat shorter" disabled={sel.beats <= 1} onClick={() => editCut(selected, { beats: sel.beats - 1 })} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="px-1.5 py-1 text-xs text-white tabular-nums">{sel.beats} beat{sel.beats > 1 ? 's' : ''}</span>
                      <button type="button" title="One beat longer" aria-label="One beat longer" disabled={sel.beats >= 16} onClick={() => editCut(selected, { beats: sel.beats + 1 })} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><Plus className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Earlier" aria-label="Move earlier" disabled={selected === 0} onClick={() => move(selected, selected - 1)} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><ArrowLeft className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Later" aria-label="Move later" disabled={selected >= reel.cuts.length - 1} onClick={() => move(selected, selected + 1)} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><ArrowRight className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Favourite: used first next time" aria-label="Favourite shot" aria-pressed={isFavourite(sel.video, selRange(selected).start, selRange(selected).end)}
                        onClick={() => toggleFavourite(selRange(selected)).catch(() => {})}
                        className={`p-1.5 rounded bg-white/5 hover:text-white ${isFavourite(sel.video, selRange(selected).start, selRange(selected).end) ? 'text-amber-300' : 'text-white/70'}`}><Star className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Never use this shot (in any video)" aria-label="Never use this shot" onClick={() => never(selected)} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-red-300"><Ban className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Next suggestion" aria-label="Replace with the next suggestion" disabled={!suggestions.length} onClick={() => replace(selected, suggestions[0])} className="p-1.5 rounded bg-white/5 text-white/70 hover:text-white disabled:opacity-30"><Shuffle className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Remove this cut" aria-label="Remove this cut" disabled={reel.cuts.length <= 1} onClick={() => removeCut(selected)} className="p-1.5 rounded bg-white/5 text-red-300/80 hover:text-red-300 disabled:opacity-30"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  {suggestions.length > 0 ? <>
                    <span className="text-xs text-white/70">Replace with one of the best shots not used yet</span>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {suggestions.slice(0, 24).map(s => (
                        <button key={key(s)} type="button" onClick={() => replace(selected, s)} title={`${names.get(s.video) ?? 'Film'} · ${fmt(s.start)}`}
                          className="relative aspect-video rounded overflow-hidden bg-black border border-white/10 hover:border-violet-400">
                          <ShotThumb video={s.video} start={s.start} length={Math.min(2, s.end - s.start)} />
                        </button>
                      ))}
                    </div>
                  </> : <p className="text-xs text-white/50">Press “Find the best shots” to get suggestions here.</p>}
                  <label className="block text-xs text-white/70">Film
                    <select value={sel.video} onChange={e => editCut(selected, { video: e.target.value, start: 0 })} className={`${field} mt-1 w-full`}>
                      {[...new Set([...reel.films, sel.video])].map(v => <option key={v} value={v} className={opt}>{names.get(v) ?? 'Film'}</option>)}
                    </select>
                  </label>
                  <Range label={`Starts at (film is ${durations[sel.video] ? fmt(durations[sel.video]) : '…'})`} value={sel.start} min={0}
                    max={Math.max(0, Math.round(((durations[sel.video] ?? sel.start + 2) - 0.2) * 4) / 4)} step={0.25}
                    onChange={start => { editCut(selected, { start }); seek(selTime.from + 0.02); }} />
                  {reel.format !== '16:9' && (
                    <Range label="Part of the picture kept (left to right)" value={Math.round((sel.focus ?? 0.5) * 100)} min={0} max={100} step={5} unit="%"
                      onChange={v => { editCut(selected, { focus: v / 100 }); seek(selTime.from + 0.02); }} />
                  )}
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
                ) : <>
                  <button type="button" onClick={() => run([reel.format])} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600">
                    <Download className="w-4 h-4" />Make the MP4 ({FORMATS[reel.format].w}×{FORMATS[reel.format].h})
                  </button>
                  <button type="button" onClick={() => run([reel.format, ...(Object.keys(FORMATS) as Format[]).filter(f => f !== reel.format)])}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white border border-violet-400/50 hover:bg-violet-500/15">
                    <Download className="w-4 h-4" />Make all 4 formats
                  </button>
                </>}
                {reel.song && !song && <span className="text-xs text-amber-200/80">The song is not loaded: the file would have no music.</span>}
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
                  <h4 className="text-xs font-semibold text-white flex items-center gap-1.5"><Cloud className="w-3.5 h-3.5" />Showreels on Bunny</h4>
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
          </>}
        </div>
      </div>
    </div>
  );
}
