// Admin → Style → Home page: colours of each section, fonts, cursor and
// animation of the home page, with the page itself as a live preview.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Monitor, RotateCcw, Save, Smartphone } from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import {
  ARABIC_FONTS, BODY_FONTS, DISPLAY_FONTS, PALETTE, SECTIONS,
  bodyFontUrl, contrast, fontUrl, hexOf, sectionColours,
  type Colour, type HomeStyle, type PaletteKey, type SectionKey,
} from '../home/homeStyle';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;
const PALETTE_KEYS = Object.keys(PALETTE) as PaletteKey[];
const SPEEDS = [0.5, 0.75, 1, 1.5, 2];

/** Removes empty parts, so the saved setting only holds real changes. */
function tidy<T>(v: T): T | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'object' || Array.isArray(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as object)) {
    const t = tidy(x);
    if (t !== undefined) out[k] = t;
  }
  return Object.keys(out).length ? (out as T) : undefined;
}

function useFontLink(href: string | undefined) {
  useEffect(() => {
    if (href && !document.querySelector(`link[href="${href}"]`)) {
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
    }
  }, [href]);
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <h3 className="text-white font-semibold">{title}</h3>
      {note && <p className="text-white/50 text-sm mt-1">{note}</p>}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

const field = 'bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-400';

/** A colour: one of the palette (follows it when the palette changes) or any other. */
function ColourPick({ value, fallback, style, onChange, label }: {
  value: Colour | undefined; fallback: Colour; style: HomeStyle; onChange: (c: Colour | undefined) => void; label: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = value ?? fallback;
  const shown = hexOf(current, style);
  const name = current.startsWith('@') ? PALETTE[current.slice(1) as PaletteKey]?.label.replace(/ \(.*\)/, '') : ({ '#ffffff': 'White', '#000000': 'Black' } as Record<string, string>)[current.toLowerCase()] ?? current.toLowerCase();
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`${label}: ${name}`}
        className="flex items-center gap-2 w-full rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-left hover:border-white/30">
        <span className="w-5 h-5 rounded-md border border-white/20 flex-none" style={{ background: shown }} />
        <span className="text-xs text-white/80 truncate">{name}</span>
        {value !== undefined && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400 flex-none" title="Changed" />}
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-60 rounded-xl border border-white/15 bg-[#1b1830] p-3 shadow-2xl">
          <p className="text-[11px] uppercase tracking-wide text-white/40 mb-2">Palette</p>
          <div className="grid grid-cols-7 gap-1.5">
            {[...PALETTE_KEYS.map(k => `@${k}`), '#ffffff', '#000000'].map(c => (
              <button key={c} type="button" title={c.startsWith('@') ? PALETTE[c.slice(1) as PaletteKey].label : c}
                onClick={() => { onChange(c); setOpen(false); }}
                className={`w-7 h-7 rounded-md border ${current === c ? 'border-white ring-2 ring-violet-400' : 'border-white/20'}`}
                style={{ background: hexOf(c, style) }} />
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-white/70">
            <input type="color" value={shown} onChange={e => onChange(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent" />
            Other colour
          </label>
          {value !== undefined && (
            <button type="button" onClick={() => { onChange(undefined); setOpen(false); }} className="mt-2 text-xs text-violet-300 hover:text-violet-200">
              Back to the original
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 text-left">
      <span>
        <span className="block text-sm text-white">{label}</span>
        {note && <span className="block text-xs text-white/45 mt-0.5">{note}</span>}
      </span>
      <span className={`relative w-10 h-6 rounded-full flex-none transition-colors ${on ? 'bg-violet-500' : 'bg-white/15'}`}>
        <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${on ? 'left-5' : 'left-1'}`} />
      </span>
    </button>
  );
}

/** The home page in a frame, scaled down, showing the draft. */
type Focus = { section: SectionKey | 'work'; n: number } | null;

function Preview({ style, focus }: { style: HomeStyle; focus: Focus }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [box, setBox] = useState({ w: 600, h: 500 });
  const [ready, setReady] = useState(false);
  const pageWidth = device === 'desktop' ? 1280 : 390;
  const scale = Math.min(1, box.w / pageWidth);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === 'hn-ready') setReady(true);
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, []);
  const send = (msg: object) => frame.current?.contentWindow?.postMessage(msg, window.location.origin);
  useEffect(() => { if (ready) send({ type: 'hn-style', style }); }, [style, ready]);
  useEffect(() => { if (ready && focus) send({ type: 'hn-goto', section: focus.section }); }, [focus, ready]);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-3 flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-xs text-white/50">Preview: not saved until you press Save</p>
        <div className="flex gap-1">
          {(['desktop', 'mobile'] as const).map(d => (
            <button key={d} type="button" onClick={() => { setDevice(d); setReady(false); }} aria-pressed={device === d}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs ${device === d ? 'bg-violet-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>
              {d === 'desktop' ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              {d === 'desktop' ? 'Computer' : 'Phone'}
            </button>
          ))}
        </div>
      </div>
      <div ref={holder} className="relative flex-1 min-h-[420px] overflow-hidden rounded-lg bg-white/5">
        <iframe key={device} ref={frame} title="Home page preview" src="/?hnPreview=1"
          style={{
            width: pageWidth, height: box.h / scale, transform: `scale(${scale})`, transformOrigin: 'top left',
            position: 'absolute', top: 0, left: device === 'mobile' ? Math.max(0, (box.w - pageWidth * scale) / 2) : 0, border: 0,
          }} />
        {!ready && <div className="absolute inset-0 grid place-items-center"><Loader2 className="w-6 h-6 text-violet-300 animate-spin" /></div>}
      </div>
    </div>
  );
}

export function HomeStyleEditor() {
  const [savedStyle, setSavedStyle] = useState<HomeStyle>({});
  const [style, setStyle] = useState<HomeStyle>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [focus, setFocusState] = useState<Focus>(null);
  const setFocus = (section: SectionKey | 'work') => setFocusState(f => (f?.section === section ? f : { section, n: (f?.n ?? 0) + 1 }));
  const showSection = (section: SectionKey | 'work') => setFocusState(f => ({ section, n: (f?.n ?? 0) + 1 }));

  useEffect(() => {
    fetch(`${API_BASE}/settings`, { headers: { Authorization: `Bearer ${publicAnonKey}` } })
      .then(r => r.json())
      .then(({ data }) => {
        const s = data?.homeStyle && typeof data.homeStyle === 'object' ? data.homeStyle : {};
        setSavedStyle(s); setStyle(s);
      })
      .catch(() => setMessage({ ok: false, text: 'Could not load the saved style. Reload the page to try again.' }))
      .finally(() => setLoading(false));
  }, []);

  const clean = useMemo(() => tidy(style) ?? {}, [style]);
  const changed = JSON.stringify(clean) !== JSON.stringify(tidy(savedStyle) ?? {});

  const set = (patch: (s: HomeStyle) => HomeStyle) => { setMessage(null); setStyle(s => patch(structuredClone(s))); };
  const setSection = (key: SectionKey, part: 'bg' | 'ink' | 'head', c: Colour | undefined) => set(s => {
    s.sections = { ...s.sections, [key]: { ...s.sections?.[key], [part]: c } };
    return s;
  });

  const d = DISPLAY_FONTS.find(f => f.family === style.fonts?.display) ?? DISPLAY_FONTS[0];
  const a = ARABIC_FONTS.find(f => f.family === style.fonts?.displayArabic) ?? ARABIC_FONTS[0];
  useFontLink(fontUrl(d.family, d.axes));
  useFontLink(fontUrl(a.family, a.axes));
  useFontLink(style.fonts?.body ? bodyFontUrl(style.fonts.body) : undefined);

  const save = async () => {
    setSaving(true); setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': localStorage.getItem('admin_token') || '' },
        body: JSON.stringify({ homeStyle: clean }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.success === false) throw new Error(j.error || `Error ${res.status}`);
      setSavedStyle(clean);
      setMessage({ ok: true, text: 'Saved. Visitors see it on their next visit. Press Republish so the copy saved with the site matches too.' });
    } catch (e) {
      setMessage({ ok: false, text: `Not saved: ${e instanceof Error ? e.message : 'unknown error'}` });
    } finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="w-6 h-6 text-violet-300 animate-spin" /></div>;

  const motionOn = style.motion?.on !== false;
  const cursorOn = style.cursor?.on !== false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-white/50 text-sm max-w-xl">Colours, fonts, cursor and animation of the home page. Anything you don't change keeps the original design.</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => { setMessage(null); setStyle(savedStyle); }} disabled={!changed}
            className="px-3 py-2 rounded-lg text-sm text-white/70 border border-white/15 hover:text-white disabled:opacity-40">Undo changes</button>
          <button type="button" onClick={() => { setMessage(null); setStyle({}); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-white/70 border border-white/15 hover:text-white">
            <RotateCcw className="w-3.5 h-3.5" />Original design
          </button>
          <button type="button" onClick={save} disabled={saving || !changed}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-violet-600 to-purple-600 disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : changed ? <Save className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            {saving ? 'Saving…' : changed ? 'Save' : 'Saved'}
          </button>
        </div>
      </div>
      {message && <p role="status" className={`text-sm rounded-lg px-3 py-2 ${message.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{message.text}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
        <div className="space-y-5 min-w-0">
          <Card title="Palette" note="Sections that use these colours change with them.">
            <div className="grid sm:grid-cols-2 gap-3">
              {PALETTE_KEYS.map(k => {
                const v = style.palette?.[k];
                return (
                  <label key={k} className="flex items-center gap-3 text-sm text-white/80">
                    <input type="color" value={v ?? PALETTE[k].value}
                      onChange={e => { const c = e.target.value; set(s => { s.palette = { ...s.palette, [k]: c }; return s; }); }}
                      className="w-9 h-9 rounded-lg cursor-pointer bg-transparent flex-none" />
                    <span className="min-w-0 flex-1">{PALETTE[k].label}</span>
                    {v && <button type="button" title="Back to the original" aria-label={`${PALETTE[k].label}: back to the original`}
                      onClick={e => { e.preventDefault(); set(s => { delete s.palette![k]; return s; }); }}
                      className="text-white/40 hover:text-white"><RotateCcw className="w-3.5 h-3.5" /></button>}
                  </label>
                );
              })}
            </div>
          </Card>

          <Card title="Sections" note="Click a section's name to see it in the preview. Header bar: the colour of the top menu while the section is under it.">
            <div className="hidden sm:grid grid-cols-[8.5rem_1fr_1fr_1fr_1.25rem] gap-2 text-[11px] uppercase tracking-wide text-white/40">
              <span /><span>Background</span><span>Text</span><span>Header bar</span><span />
            </div>
            {SECTIONS.map(({ key, label, defaults }) => {
              const o = style.sections?.[key] ?? {};
              const c = sectionColours(style, key);
              const ratio = contrast(hexOf(c.bg, style), hexOf(c.ink, style));
              return (
                <div key={key} className="space-y-1">
                  <div className="grid grid-cols-3 sm:grid-cols-[8.5rem_1fr_1fr_1fr_1.25rem] gap-2 items-center">
                    <button type="button" onClick={() => showSection(key)} className="col-span-3 sm:col-span-1 text-left text-sm text-white hover:text-violet-300">{label}</button>
                    <ColourPick label={`${label} background`} value={o.bg} fallback={defaults.bg} style={style} onChange={v => { setFocus(key); setSection(key, 'bg', v); }} />
                    <ColourPick label={`${label} text`} value={o.ink} fallback={defaults.ink} style={style} onChange={v => { setFocus(key); setSection(key, 'ink', v); }} />
                    <ColourPick label={`${label} header bar`} value={o.head} fallback={defaults.head} style={style} onChange={v => { setFocus(key); setSection(key, 'head', v); }} />
                    {(o.bg || o.ink || o.head)
                      ? <button type="button" title="Back to the original" aria-label={`${label}: back to the original`}
                          onClick={() => set(s => { delete s.sections![key]; return s; })} className="hidden sm:block text-white/40 hover:text-white"><RotateCcw className="w-3.5 h-3.5" /></button>
                      : <span className="hidden sm:block" />}
                  </div>
                  {ratio < 4.5 && <p className="text-xs text-amber-300 sm:pl-[9rem]">Text may be hard to read on this background (contrast {ratio.toFixed(1)}:1, 4.5:1 or more is recommended).</p>}
                </div>
              );
            })}
            <p className="text-xs text-white/45 pt-2">
              <button type="button" onClick={() => showSection('work')} className="text-violet-300 hover:text-violet-200">Featured projects</button>{' '}
              take their colours from each project's cover, picked automatically when you change the featured projects. Crédit du Maroc, General Electric, 3D World and Gartner keep the colours set for them.
            </p>
          </Card>

          <Card title="Fonts" note="Large headings move with the pointer: the width of the letters changes, or their weight when the font has no width setting.">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-sm text-white/80">Headings
                <select value={d.family} onChange={e => { const v = e.target.value; set(s => { s.fonts = { ...s.fonts, display: v === 'Archivo' ? undefined : v }; return s; }); }} className={`${field} mt-1 w-full`}>
                  {DISPLAY_FONTS.map(f => <option key={f.family} value={f.family} className="bg-[#1b1830]">{f.family}{f.family === 'Archivo' ? ' (original)' : ''}</option>)}
                </select>
              </label>
              <label className="block text-sm text-white/80">Headings in Arabic
                <select value={a.family} onChange={e => { const v = e.target.value; set(s => { s.fonts = { ...s.fonts, displayArabic: v === 'Cairo' ? undefined : v }; return s; }); }} className={`${field} mt-1 w-full`}>
                  {ARABIC_FONTS.map(f => <option key={f.family} value={f.family} className="bg-[#1b1830]">{f.family}{f.family === 'Cairo' ? ' (original)' : ''}</option>)}
                </select>
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <p className="rounded-lg bg-white/5 px-3 py-3 text-white text-3xl leading-none truncate" dir="ltr"
                style={{ fontFamily: `'${d.family}'`, fontWeight: d.weight, fontVariationSettings: d.axis === 'wdth' ? `'wdth' ${d.rest}` : 'normal' }}>Motion design</p>
              <p className="rounded-lg bg-white/5 px-3 py-3 text-white text-3xl leading-tight truncate" dir="rtl"
                style={{ fontFamily: `'${a.family}'`, fontWeight: a.weight }}>استوديو الحركة</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {([['sizeLatin', 'Heading size'], ['sizeArabic', 'Heading size in Arabic']] as const).map(([k, label]) => {
                const v = style.fonts?.[k] ?? 100;
                return (
                  <label key={k} className="block text-sm text-white/80">
                    <span className="flex justify-between">{label}<output className="text-white/60 tabular-nums">{v}%</output></span>
                    <input type="range" min={60} max={140} step={5} value={v}
                      onChange={e => { const n = Number(e.target.value); set(s => { s.fonts = { ...s.fonts, [k]: n === 100 ? undefined : n }; return s; }); }}
                      className="w-full accent-violet-500" />
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-white/45">100% is the size that fits each font. Headings that are too large can run off the screen: check the preview, also on the phone.</p>
            <label className="block text-sm text-white/80">Text
              <select value={style.fonts?.body ?? ''} onChange={e => { const v = e.target.value; set(s => { s.fonts = { ...s.fonts, body: v || undefined }; return s; }); }} className={`${field} mt-1 w-full`}>
                <option value="" className="bg-[#1b1830]">Same as the rest of the site (original)</option>
                {BODY_FONTS.map(f => <option key={f} value={f} className="bg-[#1b1830]">{f}</option>)}
              </select>
            </label>
          </Card>

          <Card title="Cursor" note="The round label that follows the mouse over films, links and handles (Play, Drag, Open). Phones and tablets never show it.">
            <Toggle on={cursorOn} onChange={v => set(s => { s.cursor = { ...s.cursor, on: v ? undefined : false }; return s; })} label="Show the round cursor" />
            {cursorOn && <>
              <div className="grid grid-cols-2 gap-3">
                <div className="text-sm text-white/80 space-y-1"><span>Colour</span>
                  <ColourPick label="Cursor colour" value={style.cursor?.bg} fallback="@sun" style={style} onChange={v => set(s => { s.cursor = { ...s.cursor, bg: v }; return s; })} /></div>
                <div className="text-sm text-white/80 space-y-1"><span>Text</span>
                  <ColourPick label="Cursor text" value={style.cursor?.ink} fallback="@ink" style={style} onChange={v => set(s => { s.cursor = { ...s.cursor, ink: v }; return s; })} /></div>
              </div>
              <div className="flex items-center gap-2 text-sm text-white/80">Size
                {(['s', 'm', 'l'] as const).map(z => (
                  <button key={z} type="button" aria-pressed={(style.cursor?.size ?? 'm') === z}
                    onClick={() => set(s => { s.cursor = { ...s.cursor, size: z === 'm' ? undefined : z }; return s; })}
                    className={`px-3 py-1 rounded-md ${(style.cursor?.size ?? 'm') === z ? 'bg-violet-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>
                    {z === 's' ? 'Small' : z === 'm' ? 'Medium' : 'Large'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 text-sm text-white/60">Looks like
                <span className="grid place-items-center rounded-full font-bold text-[13px]"
                  style={{ width: style.cursor?.size === 's' ? 52 : style.cursor?.size === 'l' ? 84 : 68, aspectRatio: '1', background: hexOf(style.cursor?.bg ?? '@sun', style), color: hexOf(style.cursor?.ink ?? '@ink', style) }}>Play</span>
              </div>
            </>}
          </Card>

          <Card title="Animation" note="Visitors who ask their device for less motion always get the still version, whatever is set here.">
            <Toggle on={motionOn} onChange={v => set(s => { s.motion = { ...s.motion, on: v ? undefined : false }; return s; })}
              label="Animations" note="Off: the page stays still. Films play only when clicked, projects follow each other without sliding, and the demos stop." />
            {motionOn && <>
              <Toggle on={style.motion?.headings !== false} onChange={v => set(s => { s.motion = { ...s.motion, headings: v ? undefined : false }; return s; })}
                label="Moving headings" note="Letters widen under the pointer and in a wave when a heading appears." />
              <Toggle on={style.motion?.films !== false} onChange={v => set(s => { s.motion = { ...s.motion, films: v ? undefined : false }; return s; })}
                label="Films play by themselves" note="The showreel, the projects and the icons. Off: they show their cover until clicked." />
              <label className="block text-sm text-white/80">Speed of headings and demos
                <select value={style.motion?.speed ?? 1} onChange={e => { const n = Number(e.target.value); set(s => { s.motion = { ...s.motion, speed: n === 1 ? undefined : n }; return s; }); }} className={`${field} mt-1 w-full`}>
                  {SPEEDS.map(n => <option key={n} value={n} className="bg-[#1b1830]">{n === 1 ? 'Normal' : n < 1 ? `Slower (${n}×)` : `Faster (${n}×)`}</option>)}
                </select>
              </label>
            </>}
          </Card>
        </div>

        <div className="xl:sticky xl:top-4 h-[75vh] min-w-0">
          <Preview style={clean} focus={focus} />
        </div>
      </div>
    </div>
  );
}
