// Texts of "See it work", the animated demo on a tool's page. The site has its
// own texts (locales, tools.preview); the admin saves only what was changed, in
// the tool's cardNotes (demoTitle, demo[step]).
import i18n from '../i18n';

export interface DemoStep { title?: string; text?: string }
export interface DemoTexts { demoTitle?: string; demo?: (DemoStep | null)[] }

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** The site's own texts. No steps when the tool has no animated demo. */
export function demoDefaults(slug: string | undefined, lang: string): { demoTitle: string; demo: { title: string; text: string }[] } {
  const preview = i18n.getResource(lang, 'translation', 'tools')?.preview;
  const steps = slug ? preview?.[slug] : undefined;
  return { demoTitle: preview?.title ?? '', demo: Array.isArray(steps) ? steps : [] };
}

/** Texts to show. A changed English text replaces the site's own French or Arabic
 *  one too, until it is translated: an old translation could say something else. */
export function demoTexts(slug: string | undefined, lang: string, saved?: DemoTexts | null, translated?: DemoTexts | null) {
  const en = demoDefaults(slug, 'en');
  const own = lang === 'en' ? en : demoDefaults(slug, lang);
  const pick = (get: (d: DemoTexts) => unknown) => {
    const mine = clean(get(saved ?? {}));
    if (lang === 'en') return mine || clean(get(en));
    return clean(get(translated ?? {})) || (mine && mine !== clean(get(en)) ? mine : clean(get(own)) || clean(get(en)));
  };
  return {
    demoTitle: pick(d => d.demoTitle),
    demo: en.demo.map((_, i) => ({ title: pick(d => d.demo?.[i]?.title), text: pick(d => d.demo?.[i]?.text) })),
  };
}

/** Keeps only the English texts that differ from the site's own ones. */
export function changedDemoTexts<T extends DemoTexts>(notes: T | null | undefined, slug: string | undefined): T | null | undefined {
  if (!notes || (notes.demo === undefined && notes.demoTitle === undefined)) return notes;
  const own = demoDefaults(slug, 'en');
  if (!own.demo.length) return notes;
  const { demo, demoTitle, ...rest } = notes;
  const changed = (v: unknown, d: unknown) => (clean(v) && clean(v) !== clean(d) ? clean(v) : undefined);
  const steps = own.demo.map((d, i) => {
    const title = changed(demo?.[i]?.title, d.title), text = changed(demo?.[i]?.text, d.text);
    return { ...(title && { title }), ...(text && { text }) };
  });
  const title = changed(demoTitle, own.demoTitle);
  return {
    ...rest,
    ...(title && { demoTitle: title }),
    ...(steps.some(s => Object.keys(s).length) && { demo: steps }),
  } as T;
}
