import { DEFAULT_STYLE, useSiteStyle } from '../../context/StyleContext';
import { useLogo } from '../../context/LogoContext';
import { Outlet, useLocation } from "react-router";
import { useEffect, useRef } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { ConsentBanner } from "../shared/ConsentBanner";
import { ScrollToTop } from "../shared/ScrollToTop";
import { ScrollRestoration } from "../shared/ScrollRestoration";
import { ScrollingGradientBackground } from "../shared/ScrollingGradientBackground";
import { projectId, publicAnonKey } from "/utils/supabase/info";
import { useTracker } from "../../hooks/useTracker";
import { recordVisit } from "../../utils/attribution";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

/** Retries a fetch up to `retries` times with exponential back-off.
 *  Supabase edge functions can have cold starts of 2–5 s on the first request. */
async function retryFetch(url: string, options: RequestInit, retries = 3, delay = 1200): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, delay * (attempt + 1)));
      } else {
        throw err;
      }
    }
  }
  throw new Error('retryFetch: unreachable');
}

function useDynamicFavicon() {
  const { setSiteStyle }          = useSiteStyle();
  const { setSiteMode }           = useLogo();

  useEffect(() => {
    retryFetch(`${API_BASE}/settings`, {
      headers: { Authorization: `Bearer ${publicAnonKey}` },
    })
      .then(r => r.json())
      .then(({ data }) => {
        // Apply saved site style
        if (data?.siteStyle) {
          setSiteStyle({ ...DEFAULT_STYLE, ...data.siteStyle });
        }
        // Apply active mode so Header/Footer pick the right logo variant
        if (data?.activeStyleMode === 'light' || data?.activeStyleMode === 'dark') {
          setSiteMode(data.activeStyleMode);
        }
        // Apply favicon
        const url = data?.faviconUrl;
        if (!url) return;
        let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = url;
      })
      .catch(err => console.warn('Could not load settings:', err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/**
 * Invisible component that auto-tracks:
 *  • page_view  — on every route change
 *  • page_exit  — with real time-on-page in seconds
 *  • scroll_depth — at 25 / 50 / 75 / 100 % milestones
 *  • click_map   — batched normalised click coords (x%,y%)
 */
function RouteTracker() {
  const location  = useLocation();
  const { track, flushOnExit } = useTracker();
  const prevPath   = useRef('');
  const entryTime  = useRef(Date.now());
  const timing     = useRef(true);   // false while the tab is hidden
  const milestones = useRef(new Set<number>());

  // Seconds since the page was opened (or the tab came back), at most 30 min
  // so a tab left open doesn't count as hours of reading.
  const secondsOnPage = () => Math.min(30 * 60, Math.round((Date.now() - entryTime.current) / 1000));

  // ── Page view / exit ────────────────────────────────────────────────────────
  useEffect(() => {
    if (prevPath.current && timing.current) {
      track('page_exit', {
        path:     prevPath.current,
        duration: secondsOnPage(),
      });
    }
    track('page_view', {
      path:  location.pathname,
      title: document.title || location.pathname,
    });
    prevPath.current  = location.pathname;
    entryTime.current = Date.now();
    timing.current    = true;
    milestones.current = new Set();   // reset scroll milestones per page
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // ── Contact clicks: email, WhatsApp, phone links anywhere on the site ─────
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const channel = /^mailto:/i.test(href) ? 'email'
        : /wa\.me|whatsapp/i.test(href) ? 'whatsapp'
        : /^tel:/i.test(href) ? 'phone' : null;
      if (!channel) return;
      track('contact_click', { channel, path: window.location.pathname });
      flushOnExit();   // the mail or chat app may take over the page right away
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, flushOnExit]);

  // ── Time on the last page ───────────────────────────────────────────────────
  // Moving to another page sends the time above, but leaving the site (closing
  // the tab, switching app) sent nothing, so one-page visits stayed at 0 s.
  // Send it when the tab is hidden or closed; start counting again on return.
  useEffect(() => {
    const pause = () => {
      if (!timing.current || !prevPath.current) return;
      timing.current = false;
      track('page_exit', { path: prevPath.current, duration: secondsOnPage() });
      flushOnExit();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause();
      else { entryTime.current = Date.now(); timing.current = true; }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, flushOnExit]);

  // ── Scroll depth ────────────────────────────────────────────────────────────
  useEffect(() => {
    const LEVELS = [25, 50, 75, 100];
    let timer: ReturnType<typeof setTimeout>;

    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const scrolled = window.scrollY + window.innerHeight;
        const total    = document.documentElement.scrollHeight;
        if (total <= 0) return;
        const pct = Math.round((scrolled / total) * 100);
        for (const lvl of LEVELS) {
          if (pct >= lvl && !milestones.current.has(lvl)) {
            milestones.current.add(lvl);
            track('scroll_depth', { path: location.pathname, percent: lvl });
          }
        }
      }, 250);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(timer); };
  }, [location.pathname, track]);

  // ── Click heatmap ───────────────────────────────────────────────────────────
  useEffect(() => {
    let pending: Array<{ x: number; y: number }> = [];
    let batchTimer: ReturnType<typeof setTimeout>;

    const flush = () => {
      if (pending.length === 0) return;
      const clicks = [...pending]; pending = [];
      track('click_map', { path: location.pathname, clicks });
    };

    const onClick = (e: MouseEvent) => {
      // Sample 45 % of all clicks to keep event volume manageable
      if (Math.random() > 0.45) return;
      const docH = document.documentElement.scrollHeight || 1;
      const docW = document.documentElement.scrollWidth  || 1;
      // pageX/pageY already include scroll offset
      pending.push({
        x: Math.round((e.pageX / docW)  * 100),
        y: Math.round((e.pageY / docH)  * 100),
      });
      clearTimeout(batchTimer);
      if (pending.length >= 8) flush();
      else batchTimer = setTimeout(flush, 5_000);
    };

    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      clearTimeout(batchTimer);
      flush();
    };
  }, [location.pathname, track]);

  return null;
}

export function Layout() {
  useDynamicFavicon();
  // Where the visitor came from + pages viewed, sent with lead forms.
  const { pathname } = useLocation();
  useEffect(() => { recordVisit(pathname); }, [pathname]);
  return (
    <>
      <ScrollingGradientBackground />
      <div id="fastoosh-site" className="min-h-screen text-white">
        <RouteTracker />
        <ScrollRestoration />
        <Header />
        <main>
          <Outlet />
        </main>
        <Footer />
        <ScrollToTop />
        <ConsentBanner />
      </div>
    </>
  );
}