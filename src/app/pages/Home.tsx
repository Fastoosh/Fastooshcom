// The home page. Texts: Admin → Page Text → Home. Showreel, steps and times:
// Admin → Home. Featured projects: Admin → Projects.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { publicAnonKey } from '/utils/supabase/info';
import { SeoHead } from '../components/shared/SeoHead';
import { AvailabilityBadge } from '../components/shared/AvailabilityBadge';
import { toItem, useCredit, type ShowcaseProject } from '../components/projects/ProjectShowcase';
import { VideoLightbox } from '../components/projects/VideoLightbox';
import { API_BASE } from '../utils/api';
import { DEFAULT_HOME_CONTENT, type HomeContent } from '../utils/homeContent';
import { usePageOverrides, type PageOverrides } from '../utils/pageContent';
import { loadShowcaseProjects, translateProjects, type ShowcaseData } from '../utils/showcaseProjects';
import { deepMergeTranslations, fetchTranslations } from '../utils/translations';
import { Cursor } from '../components/home/Cursor';
import { Hero } from '../components/home/Hero';
import { Icons } from '../components/home/Icons';
import { Kinetic } from '../components/home/Kinetic';
import { MotionSystem } from '../components/home/MotionSystem';
import { Tools, WebDesign } from '../components/home/WebAndTools';
import { Work } from '../components/home/Work';
import { Years } from '../components/home/Years';
import { homeTexts, TextsContext } from '../components/home/texts';
import { motionFlags } from '../components/home/hooks';
import { fontLinks, HomeStyleContext, motionOf, styleVars, type HomeStyle } from '../components/home/homeStyle';
import '../components/home/home.css';

/** The server can need a few seconds to wake up, so try again. */
async function load(path: string) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API_BASE + path, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      const j = await r.json();
      return j.success ? j.data : null;
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise(done => setTimeout(done, 1200 * (i + 1)));
    }
  }
}

interface Snapshot { content: Partial<HomeContent>; texts: PageOverrides; projects: ShowcaseProject[]; style?: HomeStyle }
const saved = (file: string) => fetch(`/snapshot/${file}`).then(r => r.json());

/** Keeps the current object when the new one says the same, so the page does not redraw. */
const unlessSame = <T,>(next: T) => (old: T) => (JSON.stringify(old) === JSON.stringify(next) ? old : next);

const STYLE_KEY = 'fastoosh_home_style';
const isPreview = () => new URLSearchParams(window.location.search).has('hnPreview');

/** Admin → Style → Home page. The last one seen is kept, so a return visit
 *  draws in the right colours at once. In the admin's preview, the draft the
 *  editor sends replaces it. */
function useHomeStyleSetting(fromSnapshot: HomeStyle | undefined) {
  const [style, setStyle] = useState<HomeStyle>(() => {
    try { return JSON.parse(localStorage.getItem(STYLE_KEY) || '{}'); } catch { return {}; }
  });
  const [draft, setDraft] = useState<HomeStyle | null>(null);
  const fresh = useRef(false);
  const keep = (s: unknown) => {
    if (!s || typeof s !== 'object') s = {};
    setStyle(unlessSame(s as HomeStyle));
    try { localStorage.setItem(STYLE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  };
  // The server's answer is newer than the copy saved when the site was published.
  useEffect(() => { if (fromSnapshot && !fresh.current) keep(fromSnapshot); }, [fromSnapshot]);
  useEffect(() => {
    let live = true;
    load('/settings').then(s => { if (live && s) { fresh.current = true; keep(s.homeStyle); } }).catch(() => { /* the saved one stays */ });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!isPreview()) return;
    const hear = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== 'object') return;
      if (e.data.type === 'hn-style') setDraft(unlessSame(e.data.style as HomeStyle));
      if (e.data.type === 'hn-goto') {
        const el = document.querySelector<HTMLElement>(`[data-sec="${String(e.data.section)}"]`);
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 40, behavior: 'instant' as ScrollBehavior });
      }
    };
    window.addEventListener('message', hear);
    window.parent?.postMessage({ type: 'hn-ready' }, window.location.origin);
    return () => window.removeEventListener('message', hear);
  }, []);
  return draft ?? style;
}

/** Shows the copy saved when the site was published at once, then the current
 *  content from the server over it. */
function useHomeData(lang: string) {
  const [content, setContent] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [work, setWork] = useState<ShowcaseData>({ projects: [], categoryLabels: {} });
  const [savedTexts, setSavedTexts] = useState<PageOverrides | null>(null);
  const [savedStyle, setSavedStyle] = useState<HomeStyle | undefined>();
  useEffect(() => {
    let live = true, freshContent = false, freshWork = false;
    const merge = (data: Partial<HomeContent> | null, trans: object) =>
      deepMergeTranslations({ ...DEFAULT_HOME_CONTENT, ...data }, trans) as HomeContent;
    Promise.all([saved('home.json'), lang === 'en' ? {} : saved(`home-${lang}.json`)])
      .then(([base, trans]: [Snapshot, any]) => {
        if (!live) return;
        setSavedTexts(base.texts);
        if (base.style) setSavedStyle(base.style);
        if (!freshContent) setContent(merge(base.content, trans.home ?? {}));
        if (!freshWork) setWork(translateProjects(base.projects, trans.projects ?? {}, trans.categories ?? {}));
      })
      .catch(() => { /* no saved copy: the server's answer is enough */ });
    Promise.all([load('/home-content'), lang === 'en' ? {} : fetchTranslations(lang, 'home')])
      .then(([data, trans]) => { if (live) { freshContent = true; setContent(unlessSame(merge(data, trans))); } })
      .catch(e => console.error('Home content:', e));
    loadShowcaseProjects(lang)
      .then(data => { if (live && data.projects.length) { freshWork = true; setWork(unlessSame(data)); } })
      .catch(e => console.error('Projects:', e));
    return () => { live = false; };
  }, [lang]);
  return { content, work, savedTexts, savedStyle };
}

/** Loads the fonts chosen in Admin → Style. */
function useFonts(urls: string[]) {
  const key = urls.join(' ');
  useEffect(() => {
    for (const href of key.split(' ')) {
      if (!document.querySelector(`link[href="${href}"]`)) {
        document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
      }
    }
  }, [key]);
}

/** Gives the header the colour of the section under it. */
function usePageFrame(styleKey: string) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('hn-page');
    const header = document.querySelector<HTMLElement>('#fastoosh-site header');
    let raf = 0;
    const apply = () => {
      raf = 0;
      const h = header?.offsetHeight ?? 64;
      root.style.setProperty('--hn-top', `${h}px`);
      let under: HTMLElement | null = null;
      for (const s of document.querySelectorAll<HTMLElement>('[data-head]')) {
        if (s.getBoundingClientRect().top <= h + 24) under = s;
      }
      // Sections give their colour as --head (Admin → Style can change it).
      const colour = under ? getComputedStyle(under).getPropertyValue('--head').trim() || under.dataset.head! : '';
      const page = document.querySelector<HTMLElement>('.hn');
      root.style.setProperty('--hn-head', colour || (page && getComputedStyle(page).getPropertyValue('--hero-head').trim()) || '#1e1a5a');
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      root.classList.remove('hn-page');
      root.style.removeProperty('--hn-top');
      root.style.removeProperty('--hn-head');
    };
  }, [styleKey]);
}

export function Home() {
  const { i18n } = useTranslation();
  const creditFor = useCredit();
  const { content, work, savedTexts, savedStyle } = useHomeData(i18n.language);
  const homeStyle = useHomeStyleSetting(savedStyle);
  const styleKey = JSON.stringify(homeStyle);
  const vars = useMemo(() => styleVars(homeStyle), [styleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Read by the sections while they draw; they draw again (key) when it changes.
  const motion = motionOf(homeStyle);
  Object.assign(motionFlags, motion);
  const motionKey = `${motion.still}${motion.films}${motion.headings}${motion.speed}`;
  useFonts(fontLinks(homeStyle, i18n.language === 'ar'));
  const { overrides, loaded } = usePageOverrides('home');
  const edits = loaded ? overrides : savedTexts ?? overrides;
  const t = useMemo(() => homeTexts(i18n.language, edits), [i18n.language, edits]);
  const [free, setFree] = useState<any>(null);
  const [player, setPlayer] = useState<{ list: ShowcaseProject[]; index: number } | null>(null);
  usePageFrame(styleKey);

  useEffect(() => {
    let live = true;
    load('/availability-calendar/current').then(d => { if (live) setFree(d); }).catch(() => { /* the badge is optional */ });
    return () => { live = false; };
  }, []);

  return (
    <TextsContext.Provider value={t}>
    <HomeStyleContext.Provider value={homeStyle}>
    <div className={`hn ${motion.still ? 'is-still' : ''}`} style={vars as React.CSSProperties} key={motionKey}>
      <SeoHead pageKey="home" fallback={{
        title: 'Fastoosh | Motion Design Studio & After Effects Tools',
        description: 'Motion design, interface animation, websites and After Effects tools. Ten years of experience, working remotely with teams everywhere.',
      }} />
      <Hero reelUrl={content.showreelUrl} reelCover={content.showreelThumbnail} />
      <Work projects={work.projects} categoryLabel={c => work.categoryLabels[c] || c} onOpen={(list, index) => setPlayer({ list, index })} />
      <Icons projects={work.projects} />
      <MotionSystem />
      <WebDesign />
      <Tools />
      <Years />
      <section className="hn-process" data-head="#17152b" data-sec="process">
        <div>
          <h2 className="hn-display">{t.process.title}</h2>
          <ol>{content.processSteps.map(s => <li key={s.number}><b>{s.title}</b><span>{s.description}</span></li>)}</ol>
        </div>
        <div>
          <h2 className="hn-display">{t.process.times}</h2>
          <dl>{content.turnaroundRows.map((r, i) => <div key={i}><dt>{r.label}</dt><dd>{r.time}</dd></div>)}</dl>
          {content.turnaroundNote && <p>{content.turnaroundNote}</p>}
        </div>
      </section>
      <section className="hn-end" data-head="#1e1a5a" data-sec="end">
        <Kinetic lines={t.end.lines} />
        <p>{content.ctaSubtitle}</p>
        <div className="hn-actions">
          <Link to="/work-with-us" className="hn-btn">{t.hero.start}</Link>
          {free && <AvailabilityBadge status={free.status} message={free.message} months={free.months} firstAvailable={free.firstAvailable} />}
        </div>
      </section>
      {player && (
        <VideoLightbox items={player.list.map(p => toItem(p, p.videoUrl!, creditFor(p)))} index={player.index} byProject
          onIndex={index => setPlayer({ ...player, index })} onClose={() => setPlayer(null)} />
      )}
      <Cursor />
    </div>
    </HomeStyleContext.Provider>
    </TextsContext.Provider>
  );
}
