// Shared by Social video and Showreel: brand settings (the Style tab and the
// site logo), and the small form parts of both screens.
import { useEffect, useRef, useState } from 'react';
import { getBunnyVideoGuid } from '../../../utils/videoProvider';
import type { Project } from '../adminShared';
import { projectId as supabaseProject, publicAnonKey } from '/utils/supabase/info';
import { DISPLAY_FONTS, PALETTE, fontUrl, hexOf, type HomeStyle, type PaletteKey } from '../../home/homeStyle';
import { DEFAULT_RECIPE } from './reel';

export const field = 'bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-violet-400';
export const opt = 'bg-[#1b1830]';
export const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export function videosOf(p: Project | undefined) {
  if (!p) return [];
  return [...new Set([p.videoUrl, ...(p.screenshots ?? [])].filter(v => !!getBunnyVideoGuid(v)))];
}


// ── Brand: the Style tab's colours and heading font, and the site logo ─────

export const SETTINGS_URL = `https://${supabaseProject}.supabase.co/functions/v1/make-server-e07959ec/settings`;

export function useHomeStyle() {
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
export function useCanvasFont(family: string, weight: number) {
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
export function useLogoImage(url: string | null) {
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

export const isDark = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.55;
};

export const brandColours = (hs: HomeStyle) =>
  [...new Set([...(Object.keys(PALETTE) as PaletteKey[]).map(k => hexOf(`@${k}`, hs).toLowerCase()), '#ffffff', '#000000', DEFAULT_RECIPE.background])];


// ── Small parts ──────────────────────────────────────────────────────────────

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-xs text-white/80 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 accent-violet-500" />
      <span>{children}</span>
    </label>
  );
}

export function Swatches({ label, value, colours, onChange }: { label: string; value: string; colours: string[]; onChange: (c: string) => void }) {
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

export function TileSelect({ value, count, onChange }: { value: number; count: number; onChange: (n: number) => void }) {
  return (
    <select value={value < count ? value : -1} onChange={e => onChange(Number(e.target.value))} className={field}>
      <option value={-1} className={opt}>Middle tile</option>
      {Array.from({ length: count }, (_, k) => <option key={k} value={k} className={opt}>Tile {k + 1}</option>)}
    </select>
  );
}

export function Panel({ title, children, note }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="text-white font-semibold text-sm">{title}</h3>
      {note && <p className="text-white/45 text-xs mt-1">{note}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function Range({ label, value, min, max, step, unit = 's', onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <label className="block text-xs text-white/70">
      <span className="flex justify-between">{label}<output className="tabular-nums text-white/90">{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-violet-500" />
    </label>
  );
}

export function Choice<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`px-2.5 py-1 rounded-md text-xs ${value === v ? 'bg-violet-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{label}</button>
      ))}
    </div>
  );
}


// ── Undo and shortcuts ───────────────────────────────────────────────────────

/** Undo and redo for one value. Changes less than 0.7 s apart (a slider being
 *  dragged) count as one step. A new `reset` starts the history again. */
export function useHistory<T>(value: T, set: (v: T) => void, reset: unknown) {
  const past = useRef<T[]>([]), future = useRef<T[]>([]);
  const last = useRef(value), quiet = useRef(false), at = useRef(0);
  const [, redraw] = useState(0);
  useEffect(() => { past.current = []; future.current = []; last.current = value; redraw(n => n + 1); }, [reset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (value === last.current) return;
    if (quiet.current) { quiet.current = false; last.current = value; return; }
    const now = Date.now();
    if (now - at.current > 700) {
      past.current.push(last.current);
      if (past.current.length > 100) past.current.shift();
    }
    future.current = [];
    at.current = now; last.current = value; redraw(n => n + 1);
  }, [value]);
  const step = (from: React.MutableRefObject<T[]>, to: React.MutableRefObject<T[]>) => {
    const v = from.current.pop();
    if (v === undefined) return;
    to.current.push(last.current);
    quiet.current = true; at.current = 0;
    set(v); redraw(n => n + 1);
  };
  return {
    undo: () => step(past, future), redo: () => step(future, past),
    canUndo: past.current.length > 0, canRedo: future.current.length > 0,
  };
}

/** Keyboard shortcuts: 'mod+z' is Ctrl+Z (Cmd+Z on a Mac). Keys typed in a
 *  field, a list or a slider are left alone; so is Space on a button. */
export function useShortcuts(keys: Record<string, (() => void) | undefined>, on = true) {
  const ref = useRef(keys);
  ref.current = keys;
  useEffect(() => {
    if (!on) return;
    const hear = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === ' ' && el.closest('button, a')) return;
      const name = `${e.ctrlKey || e.metaKey ? 'mod+' : ''}${e.shiftKey && e.key.length === 1 && /[a-z]/i.test(e.key) ? 'shift+' : ''}${e.key.length === 1 ? e.key.toLowerCase() : e.key}`;
      const f = ref.current[name];
      if (f) { e.preventDefault(); f(); }
    };
    addEventListener('keydown', hear);
    return () => removeEventListener('keydown', hear);
  }, [on]);
}

/** Undo and redo buttons, with the shortcuts in their titles. */
export function UndoRedo({ undo, redo, canUndo, canRedo }: ReturnType<typeof useHistory>) {
  const b = 'px-2 py-1 rounded-md text-xs bg-white/5 text-white/70 hover:text-white disabled:opacity-30';
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" className={b}>↶ Undo</button>
      <button type="button" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" className={b}>↷ Redo</button>
    </div>
  );
}

export const SHORTCUTS_HELP = 'Space play or pause · ← → previous or next · Delete remove · Ctrl+Z undo · Ctrl+Shift+Z redo';
