// Small helpers for the texts of the tool pages.
import i18n from '../i18n';

/** Locale for dates. Arabic keeps the Latin digits used on the rest of the site. */
export const dateLocale = (lang: string) => (lang === 'ar' ? 'ar-EG-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-US');

/** The server answers in English: other languages get the closest translated text. */
export function serverError(message: string | undefined, fallbackKey = 'tools.ui.errors.generic'): string {
  if (message && i18n.language === 'en') return message;
  const known = !message ? null
    : /expired|too many|request a new/i.test(message) ? 'newCode'
    : /incorrect|invalid code/i.test(message) ? 'wrongCode'
    : /email address/i.test(message) ? 'email'
    : null;
  return i18n.t(known ? `tools.ui.errors.${known}` : fallbackKey);
}
