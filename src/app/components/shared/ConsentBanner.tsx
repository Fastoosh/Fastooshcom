// Visit statistics notice, styled like the home page (indigo card, yellow
// control). Shown until the visitor chooses; the footer's "Privacy choices"
// link opens it again. See utils/consent.ts.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CONSENT_EVENTS, getConsent, setConsent, type ConsentChoice } from '../../utils/consent';

export function ConsentBanner() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<ConsentChoice | null>(null);

  useEffect(() => {
    // The owner's own browser is never counted, so it never needs asking.
    let isAdmin = false;
    try { isAdmin = !!(localStorage.getItem('fastoosh_is_admin') || localStorage.getItem('admin_token')); } catch { /* ignore */ }
    const choice = getConsent();
    setCurrent(choice);
    if (!choice && !isAdmin) setOpen(true);
    const reopen = () => { setCurrent(getConsent()); setOpen(true); };
    window.addEventListener(CONSENT_EVENTS.open, reopen);
    return () => window.removeEventListener(CONSENT_EVENTS.open, reopen);
  }, []);

  if (!open) return null;

  const choose = (c: ConsentChoice) => { setConsent(c); setCurrent(c); setOpen(false); };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t('consent.title')}
      className="fixed z-[90] bottom-3 inset-x-3 sm:inset-x-auto sm:start-5 sm:bottom-5 sm:max-w-[26rem] rounded-2xl bg-[#1e1a5a] text-[#efeefb] shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)] ring-1 ring-white/10 px-3.5 py-3 sm:p-5"
    >
      {/* Phones: no title and tighter, so it does not cover the page's own buttons */}
      <p
        className="hidden sm:block text-lg leading-tight mb-2"
        style={{ fontFamily: "'Archivo', 'Arial Narrow', sans-serif", fontVariationSettings: "'wdth' 80", fontWeight: 800 }}
      >
        {t('consent.title')}
      </p>
      <p className="text-xs leading-snug sm:text-sm sm:leading-relaxed text-[#efeefb]/80">
        {t('consent.text')}{' '}
        <Link to="/privacy" className="underline underline-offset-2 font-semibold text-white" onClick={() => setOpen(false)}>
          {t('consent.privacy')}
        </Link>
      </p>
      {current && (
        <p className="mt-2 text-xs text-[#efeefb]/60">
          {current === 'accepted' ? t('consent.nowAccepted') : t('consent.nowDeclined')}
        </p>
      )}
      <div className="mt-2.5 sm:mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => choose('accepted')}
          className="min-h-9 sm:min-h-11 px-4 sm:px-5 rounded-[10px] bg-[#ffd23f] text-[#17152b] font-bold text-xs sm:text-sm hover:-translate-y-0.5 transition-transform"
        >
          {t('consent.accept')}
        </button>
        <button
          type="button"
          onClick={() => choose('declined')}
          className="min-h-9 sm:min-h-11 px-3 sm:px-4 rounded-[10px] bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm transition-colors"
        >
          {t('consent.decline')}
        </button>
      </div>
    </div>
  );
}
