import { useLayoutEffect } from 'react';
import i18n from '../i18n';

// The admin is always English, left to right. i18n.ts sets <html dir/lang>
// from the language last picked on the public site (fastoosh_lang), which
// made the admin open right to left after Arabic was chosen. This keeps the
// saved choice and puts the site's direction back on leaving the admin.
export function useAdminDirection() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => { root.dir = 'ltr'; root.lang = 'en'; };
    apply();
    i18n.on('languageChanged', apply);
    return () => {
      i18n.off('languageChanged', apply);
      root.dir  = i18n.language === 'ar' ? 'rtl' : 'ltr';
      root.lang = i18n.language;
    };
  }, []);
}
