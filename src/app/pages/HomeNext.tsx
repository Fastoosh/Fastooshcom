// The new home page, on /home-preview until it replaces Home.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { publicAnonKey } from '/utils/supabase/info';
import { SeoHead } from '../components/shared/SeoHead';
import { AvailabilityBadge } from '../components/shared/AvailabilityBadge';
import { DEFAULT_HOME_CONTENT, type HomeContent } from '../components/admin/HomeTab';
import { toItem, useCredit, type ShowcaseProject } from '../components/projects/ProjectShowcase';
import { VideoLightbox } from '../components/projects/VideoLightbox';
import { API_BASE } from '../utils/api';
import { loadShowcaseProjects } from '../utils/showcaseProjects';
import { deepMergeTranslations, fetchTranslations } from '../utils/translations';
import { Cursor } from '../components/home-next/Cursor';
import { Hero } from '../components/home-next/Hero';
import { Icons } from '../components/home-next/Icons';
import { Kinetic } from '../components/home-next/Kinetic';
import { MotionSystem } from '../components/home-next/MotionSystem';
import { Tools, WebDesign } from '../components/home-next/WebAndTools';
import { Work } from '../components/home-next/Work';
import { Years } from '../components/home-next/Years';
import { useTexts } from '../components/home-next/texts';
import '../components/home-next/home-next.css';

const FONT = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap';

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

/** Loads the display font and gives the header the colour of the section under it. */
function usePageFrame() {
  useEffect(() => {
    const root = document.documentElement;
    if (!document.querySelector(`link[href="${FONT}"]`)) {
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONT }));
    }
    root.classList.add('hn-page');
    const header = document.querySelector<HTMLElement>('#fastoosh-site header');
    let raf = 0;
    const apply = () => {
      raf = 0;
      const h = header?.offsetHeight ?? 64;
      root.style.setProperty('--hn-top', `${h}px`);
      let colour = '#1e1a5a';
      for (const s of document.querySelectorAll<HTMLElement>('[data-head]')) {
        if (s.getBoundingClientRect().top <= h + 24) colour = s.dataset.head!;
      }
      root.style.setProperty('--hn-head', colour);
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
  }, []);
}

export function HomeNext() {
  const { i18n } = useTranslation();
  const t = useTexts();
  const creditFor = useCredit();
  const [content, setContent] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [work, setWork] = useState<{ projects: ShowcaseProject[]; labels: Record<string, string> }>({ projects: [], labels: {} });
  const [free, setFree] = useState<any>(null);
  const [player, setPlayer] = useState<{ list: ShowcaseProject[]; index: number } | null>(null);
  usePageFrame();

  useEffect(() => {
    let live = true;
    const lang = i18n.language;
    Promise.all([load('/home-content'), lang === 'en' ? {} : fetchTranslations(lang, 'home')])
      .then(([data, trans]) => { if (live) setContent(deepMergeTranslations({ ...DEFAULT_HOME_CONTENT, ...data }, trans) as HomeContent); })
      .catch(e => console.error('Home content:', e));
    loadShowcaseProjects(lang)
      .then(({ projects, categoryLabels }) => { if (live) setWork({ projects, labels: categoryLabels }); })
      .catch(e => console.error('Projects:', e));
    return () => { live = false; };
  }, [i18n.language]);
  useEffect(() => {
    let live = true;
    load('/availability-calendar/current').then(d => { if (live) setFree(d); }).catch(() => { /* the badge is optional */ });
    return () => { live = false; };
  }, []);

  return (
    <div className="hn">
      <SeoHead pageKey="home-preview" fallback={{ title: 'Fastoosh home preview', noIndex: true }} />
      <Hero reelUrl={content.showreelUrl} reelCover={content.showreelThumbnail} />
      <Work projects={work.projects} categoryLabel={c => work.labels[c] || c} onOpen={(list, index) => setPlayer({ list, index })} />
      <Icons projects={work.projects} />
      <MotionSystem />
      <WebDesign />
      <Tools />
      <Years />
      <section className="hn-process" data-head="#17152b">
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
      <section className="hn-end" data-head="#1e1a5a">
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
  );
}
