// Words of the home page: built-in text in src/locales/*.json ("home"), with
// the admin's edits (Admin → Page Text → Home) on top.
import { createContext, useContext } from 'react';
import en from '../../../locales/en.json';
import fr from '../../../locales/fr.json';
import ar from '../../../locales/ar.json';
import { baseLang, hasValue, type PageOverrides } from '../../utils/pageContent';

export type Texts = typeof en.home;
const all: Record<string, Texts> = { en: en.home, fr: fr.home, ar: ar.home };

/** Edits are saved under paths such as "hero.sub". */
export function homeTexts(lng: string, edits: PageOverrides): Texts {
  const lang = baseLang(lng);
  const texts = structuredClone(all[lang]);
  for (const [path, value] of Object.entries(edits[lang] ?? {})) {
    if (!hasValue(value)) continue;
    const keys = path.split('.');
    const last = keys.pop()!;
    const group = keys.reduce<any>((o, k) => o?.[k], texts);
    if (group && last in group) group[last] = value;
  }
  return texts;
}

export const TextsContext = createContext<Texts>(en.home);
export const useTexts = () => useContext(TextsContext);

export const fill = (s: string, values: Record<string, string | number>) =>
  s.replace(/\{\{(\w+)\}\}/g, (_, k) => String(values[k] ?? ''));
