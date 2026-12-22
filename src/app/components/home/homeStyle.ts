// Home page look, set in Admin → Style → Home page. Saved as the site setting
// "homeStyle". Anything left out keeps the design's own value.
import { createContext, useContext } from 'react';

export type PaletteKey = 'ink' | 'indigo' | 'sky' | 'pale' | 'lilac' | 'sun' | 'night';
export type SectionKey = 'hero' | 'more' | 'icons' | 'system' | 'web' | 'tools' | 'years' | 'process' | 'end';
/** A colour: '#rrggbb', or '@name' for a palette colour, which follows the palette. */
export type Colour = string;
export interface SectionColours { bg?: Colour; ink?: Colour; head?: Colour }

export interface HomeStyle {
  palette?: Partial<Record<PaletteKey, string>>;
  sections?: Partial<Record<SectionKey, SectionColours>>;
  fonts?: { display?: string; displayArabic?: string; body?: string; sizeLatin?: number; sizeArabic?: number };
  cursor?: { on?: boolean; bg?: Colour; ink?: Colour; size?: 's' | 'm' | 'l' };
  motion?: { on?: boolean; headings?: boolean; films?: boolean; speed?: number };
}

export const PALETTE: Record<PaletteKey, { value: string; label: string }> = {
  indigo: { value: '#1e1a5a', label: 'Violet-blue' },
  sky:    { value: '#9fdbe0', label: 'Sky' },
  pale:   { value: '#efeefb', label: 'Pale lavender' },
  lilac:  { value: '#a9a2ff', label: 'Lilac' },
  sun:    { value: '#ffd23f', label: 'Yellow (buttons, cursor)' },
  ink:    { value: '#17152b', label: 'Ink (dark text)' },
  night:  { value: '#15131f', label: 'Night (dark sections)' },
};

export const SECTIONS: { key: SectionKey; label: string; defaults: Required<SectionColours> }[] = [
  { key: 'hero',    label: 'Opening',             defaults: { bg: '@sky',    ink: '@indigo', head: '@indigo' } },
  { key: 'more',    label: 'More projects',       defaults: { bg: '@night',  ink: '#ffffff', head: '@night' } },
  { key: 'icons',   label: 'Icons',               defaults: { bg: '#ffffff', ink: '@ink',    head: '@ink' } },
  { key: 'system',  label: 'Motion system',       defaults: { bg: '@indigo', ink: '#ffffff', head: '@indigo' } },
  { key: 'web',     label: 'Web design',          defaults: { bg: '#ffffff', ink: '@ink',    head: '@ink' } },
  { key: 'tools',   label: 'Tools',               defaults: { bg: '@pale',   ink: '@indigo', head: '@indigo' } },
  { key: 'years',   label: 'Ten years and clients', defaults: { bg: '@night', ink: '#ffffff', head: '@night' } },
  { key: 'process', label: 'Process and times',   defaults: { bg: '#ffffff', ink: '@ink',    head: '@ink' } },
  { key: 'end',     label: 'Contact',             defaults: { bg: '@indigo', ink: '#ffffff', head: '@indigo' } },
];

/** How the moving headings change: the width axis, or the weight. */
export interface DisplayFont {
  family: string; axes: string; axis: 'wdth' | 'wght';
  /** Value at rest and under the pointer, on that axis. */
  rest: number; near: number;
  weight: number;
  /** Size against the default, so a heading still fits its line. */
  scale: number;
  fallback: string;
}

const wd = (family: string, axes: string, scale: number, rest = 80, near = 125): DisplayFont =>
  ({ family, axes, axis: 'wdth', rest, near, weight: 800, scale, fallback: "'Arial Narrow', sans-serif" });
const wg = (family: string, axes: string, scale: number, weight = 800, near = 350, fallback = 'sans-serif'): DisplayFont =>
  ({ family, axes, axis: 'wght', rest: weight, near, weight, scale, fallback });

export const DISPLAY_FONTS: DisplayFont[] = [
  wd('Archivo', 'wdth,wght@62..125,100..900', 1),
  wd('Anybody', 'wdth,wght@50..150,100..900', 0.9),
  wd('Saira', 'wdth,wght@50..125,100..900', 1),
  wd('Encode Sans', 'wdth,wght@75..125,100..900', 0.95),
  wd('Roboto Flex', 'wdth,wght@25..151,100..1000', 0.85),
  wd('Mona Sans', 'wdth,wght@75..125,200..900', 1),
  wd('Bricolage Grotesque', 'wdth,wght@75..100,200..800', 1, 75, 100),
  wg('Big Shoulders Display', 'wght@100..900', 1),
  wg('Oswald', 'wght@200..700', 1, 700, 300),
  wg('Unbounded', 'wght@200..900', 0.65),
  wg('Fraunces', 'wght@100..900', 0.8, 800, 350, 'serif'),
];

export const ARABIC_FONTS: DisplayFont[] = [
  wg('Cairo', 'wght@200..1000', 1),
  wg('Alexandria', 'wght@100..900', 0.9),
  wg('Noto Kufi Arabic', 'wght@100..900', 0.9),
  wg('Changa', 'wght@200..800', 1),
  wg('Readex Pro', 'wght@160..700', 1, 700, 300),
  wg('Vazirmatn', 'wght@100..900', 1),
  wg('El Messiri', 'wght@400..700', 1, 700, 400),
  wg('Rubik', 'wght@300..900', 1),
];

export const BODY_FONTS = ['Inter', 'DM Sans', 'Manrope', 'Plus Jakarta Sans', 'Figtree', 'Outfit', 'Work Sans', 'IBM Plex Sans', 'Instrument Sans', 'Rubik'];

export const fontUrl = (family: string, axes: string) =>
  `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:${axes}&display=swap`;
export const bodyFontUrl = (family: string) => fontUrl(family, 'wght@400;500;600;700');

export const displayFont = (s: HomeStyle) => DISPLAY_FONTS.find(f => f.family === s.fonts?.display) ?? DISPLAY_FONTS[0];
export const arabicFont = (s: HomeStyle) => ARABIC_FONTS.find(f => f.family === s.fonts?.displayArabic) ?? ARABIC_FONTS[0];

/** The font links the page needs (the default display font is always loaded). */
export function fontLinks(s: HomeStyle, rtl: boolean): string[] {
  const d = displayFont(s), a = arabicFont(s);
  const out = [fontUrl(d.family, d.axes)];
  if (rtl && a.family !== 'Cairo') out.push(fontUrl(a.family, a.axes));
  if (s.fonts?.body && BODY_FONTS.includes(s.fonts.body)) out.push(bodyFontUrl(s.fonts.body));
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i;
/** A stored colour as CSS, or undefined when it is not valid. */
export function css(c: Colour | undefined): string | undefined {
  if (!c) return undefined;
  if (c.startsWith('@')) return c.slice(1) in PALETTE ? `var(--${c.slice(1)})` : undefined;
  return HEX.test(c) ? c : undefined;
}
/** The hex a colour shows, with the palette given. */
export function hexOf(c: Colour | undefined, s: HomeStyle): string {
  if (!c) return '#000000';
  if (c.startsWith('@')) { const k = c.slice(1) as PaletteKey; return s.palette?.[k] ?? PALETTE[k]?.value ?? '#000000'; }
  return c;
}

export const sectionColours = (s: HomeStyle, key: SectionKey): Required<SectionColours> => {
  const d = SECTIONS.find(x => x.key === key)!.defaults;
  const o = s.sections?.[key] ?? {};
  return { bg: css(o.bg) ? o.bg! : d.bg, ink: css(o.ink) ? o.ink! : d.ink, head: css(o.head) ? o.head! : d.head };
};

const SPEEDS = [0.5, 0.75, 1, 1.5, 2];
export const speedOf = (s: HomeStyle) => (SPEEDS.includes(s.motion?.speed ?? 1) ? s.motion?.speed ?? 1 : 1);
const pct = (n: number | undefined) => (typeof n === 'number' && n >= 60 && n <= 140 ? n / 100 : 1);

/** CSS variables for the page wrapper. */
export function styleVars(s: HomeStyle): Record<string, string> {
  const v: Record<string, string> = {};
  for (const k of Object.keys(PALETTE) as PaletteKey[]) {
    const c = s.palette?.[k];
    if (c && HEX.test(c)) v[`--${k}`] = c;
  }
  for (const { key } of SECTIONS) {
    const c = sectionColours(s, key);
    v[`--${key}-bg`] = css(c.bg)!;
    v[`--${key}-ink`] = css(c.ink)!;
    v[`--${key}-head`] = css(c.head)!;
  }
  const d = displayFont(s), a = arabicFont(s);
  v['--fd'] = `'${d.family}', ${d.fallback}`;
  v['--fd-var'] = d.axis === 'wdth' ? `'wdth' ${d.rest}` : 'normal';
  v['--fd-w'] = String(d.weight);
  v['--ds-l'] = String(+(d.scale * pct(s.fonts?.sizeLatin)).toFixed(3));
  v['--fa'] = `'${a.family}', sans-serif`;
  v['--fa-w'] = String(a.weight);
  v['--ds-a'] = String(+(a.scale * pct(s.fonts?.sizeArabic)).toFixed(3));
  if (s.fonts?.body && BODY_FONTS.includes(s.fonts.body)) v['--fb'] = `'${s.fonts.body}', sans-serif`;
  const cur = s.cursor ?? {};
  if (css(cur.bg)) v['--cursor-bg'] = css(cur.bg)!;
  if (css(cur.ink)) v['--cursor-ink'] = css(cur.ink)!;
  v['--cursor-size'] = cur.size === 's' ? '4rem' : cur.size === 'l' ? '6.5rem' : '5.25rem';
  v['--speed'] = String(speedOf(s));
  return v;
}

/** What may move, after the visitor's own reduced-motion setting. */
export interface Motion { still: boolean; headings: boolean; films: boolean; speed: number }
export const motionOf = (s: HomeStyle): Motion => {
  const still = s.motion?.on === false;
  return { still, headings: !still && s.motion?.headings !== false, films: !still && s.motion?.films !== false, speed: speedOf(s) };
};

export const HomeStyleContext = createContext<HomeStyle>({});
export const useHomeStyle = () => useContext(HomeStyleContext);

// ── Colours of a featured project, from the edges of its cover ───────────────

export interface AutoLook { bg: string; ink: string; head: string }

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
const lum = (r: number, g: number, b: number) => {
  const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/** WCAG contrast ratio of two hex colours. */
export function contrast(a: string, b: string): number {
  const l = (h: string) => { const n = parseInt(h.slice(1), 16); return lum(n >> 16, (n >> 8) & 255, n & 255); };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Text and header colours that go with a background. */
export function lookFrom(bg: string): AutoLook {
  const n = parseInt(bg.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const L = lum(r, g, b);
  // White text when it reads better than near-black.
  const dark = (1.05) / (L + 0.05) >= (L + 0.05) / 0.06;
  if (dark) return { bg, ink: '#ffffff', head: bg };
  // A deep shade of the same hue, for text and the header.
  const shade = (k: number) => hex(r * k, g * k, b * k);
  return { bg, ink: shade(0.14), head: shade(0.32) };
}

const CACHE = 'fastoosh_cover_colours';
const memory: Record<string, AutoLook | null> = (() => {
  try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; }
})();

/** The most common colour along the cover's edges. Null when the picture
 *  cannot be read (another site that does not allow it). */
export function coverLook(url: string): Promise<AutoLook | null> {
  if (url in memory) return Promise.resolve(memory[url]);
  return new Promise(done => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => done(null);
    img.onload = () => {
      let look: AutoLook | null = null;
      try {
        const W = 96, H = 54, c = document.createElement('canvas');
        c.width = W; c.height = H;
        const x = c.getContext('2d')!;
        x.drawImage(img, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H).data;
        const bins = new Map<number, number[]>();
        for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
          if (Math.min(X, y, W - 1 - X, H - 1 - y) > 3) continue;
          const i = (y * W + X) * 4;
          const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4);
          const v = bins.get(k) ?? [0, 0, 0, 0];
          v[0] += d[i]; v[1] += d[i + 1]; v[2] += d[i + 2]; v[3]++;
          bins.set(k, v);
        }
        const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0];
        if (top) look = lookFrom(hex(top[0] / top[3], top[1] / top[3], top[2] / top[3]));
      } catch { look = null; }
      memory[url] = look;
      try { localStorage.setItem(CACHE, JSON.stringify(memory)); } catch { /* full: fine */ }
      done(look);
    };
    img.src = url;
  });
}
