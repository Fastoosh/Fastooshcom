// Featured projects, one screen each in the film's own colours, then every
// other project in two rows that travel sideways with the scroll.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getBunnyVideoGuid } from '../../utils/videoProvider';
import { categoriesOf } from '../../utils/projectCategories';
import { firstSentence, pageOf, useCredit, type ShowcaseProject } from '../projects/ProjectShowcase';
import { usePreviewTrigger, VideoPreview } from '../projects/VideoPreview';
import { Film } from './Film';
import { Kinetic } from './Kinetic';
import { prefersReduced, useMedia, useReduced } from './hooks';
import { fill, useTexts } from './texts';
import { coverLook, type AutoLook } from './homeStyle';

interface Look {
  layout: 'corner' | 'full' | 'centre' | 'side' | 'card';
  bg: string; ink: string; head: string;
  /** The film's edges colour the whole section. */
  spill?: boolean;
  from?: number;
}

// Colours measured in each film. Any other featured project gets a framed card
// in the colour of its cover's edges (see useCoverLooks).
const LOOKS: Record<string, Look> = {
  'cdm':              { layout: 'corner', bg: '#f89f17', ink: '#1d1204', head: '#4a2500', spill: true, from: 0.2 },
  'general-electric': { layout: 'full',   bg: '#07090b', ink: '#ffffff', head: '#07090b' },
  '3d-world':         { layout: 'centre', bg: '#5a9bc9', ink: '#0d0b1f', head: '#1c1a38', spill: true },
  'gartner':          { layout: 'side',   bg: '#e7e7e7', ink: '#14245a', head: '#14245a', from: 0.15 },
};
const CARDS: Look[] = [
  { layout: 'card', bg: '#1e1a5a', ink: '#ffffff', head: '#1e1a5a' },
  { layout: 'card', bg: '#efeefb', ink: '#1e1a5a', head: '#1e1a5a' },
  { layout: 'card', bg: '#15131f', ink: '#ffffff', head: '#15131f' },
];

function Chapter({ project, look, meta, covered, ready, onOpen }: { project: ShowcaseProject; look: Look; meta: string; covered: boolean; ready: boolean; onOpen: () => void }) {
  const t = useTexts().work;
  const ref = useRef<HTMLElement>(null);
  const [name, ...rest] = project.title.split(/ [-–—] /);
  // Long names break into lines: the longest word, or half the name, sets the size.
  const len = Math.max(...name.split(' ').map(w => w.length), Math.ceil(name.length / 2));
  return (
    <article ref={ref} className={`hn-chapter is-${look.layout}`} data-head={look.head}
      style={{ background: look.bg, color: look.ink, '--head': look.head, '--len': len } as React.CSSProperties}>
      <div className="hn-chapter-title">
        <Kinetic as="h3" lines={[name]} />
        {rest.length > 0 && <p className="hn-chapter-tail">{rest.join(' - ')}</p>}
      </div>
      <button type="button" className="hn-chapter-film" data-cursor="play" onClick={onOpen} aria-label={fill(t.watch, { title: project.title })}>
        <Film guid={getBunnyVideoGuid(project.videoUrl)} cover={project.imageUrl} from={look.from} spill={look.spill ? ref : undefined} paused={covered} ready={ready} />
      </button>
      <div className="hn-chapter-text">
        <p className="hn-meta">{meta}</p>
        <p>{firstSentence(project.description)}</p>
        <Link to={pageOf(project)} className="hn-link">{t.see}<ArrowRight className="rtl:rotate-180" aria-hidden="true" /></Link>
      </div>
    </article>
  );
}

function Thumb({ project, onOpen }: { project: ShowcaseProject; onOpen: () => void }) {
  const t = useTexts().work;
  const { ref, active, touch, handlers } = usePreviewTrigger<HTMLButtonElement>({ touchPlays: false });
  return (
    <button ref={ref} type="button" className="hn-thumb" data-cursor="play" {...handlers} onClick={onOpen} aria-label={fill(t.watch, { title: project.title })}>
      <span className="hn-thumb-film"><VideoPreview guid={getBunnyVideoGuid(project.videoUrl)} cover={project.imageUrl} active={active} once={touch} /></span>
      <span className="hn-thumb-name">{project.title}</span>
    </button>
  );
}

/** Scrolls sideways with the page, and by hand: swipe, drag or keyboard. */
function Row({ projects, back, onOpen }: { projects: ShowcaseProject[]; back?: boolean; onOpen: (p: ShowcaseProject) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    const span = () => Math.min(el.scrollWidth - el.clientWidth, el.clientWidth * 0.9);
    let pos = back ? span() : 0; // kept apart: browsers round scrollLeft
    el.scrollLeft = sign * pos;
    let byHand = prefersReduced(), raf = 0;
    let last = el.getBoundingClientRect().top;
    const follow = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const gone = last - r.top;
      last = r.top;
      if (byHand || r.bottom < -200 || r.top > innerHeight + 200) return;
      pos = Math.min(span(), Math.max(0, pos + gone * (span() / (innerHeight + r.height)) * (back ? -1 : 1)));
      el.scrollLeft = sign * pos;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(follow); };
    const take = () => { byHand = true; };
    let from: { x: number; left: number } | null = null;
    const down = (e: PointerEvent) => {
      dragged.current = false;
      if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: el.scrollLeft };
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (!dragged.current && Math.abs(dx) < 6) return;
      dragged.current = byHand = true;
      el.scrollLeft = from.left - dx;
    };
    const up = () => { from = null; };
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) byHand = true; };
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('touchstart', take, { passive: true });
    el.addEventListener('focusin', take);
    el.addEventListener('wheel', wheel, { passive: true });
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('touchstart', take);
      el.removeEventListener('focusin', take);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [back, projects.length]);
  return (
    <div ref={ref} className="hn-row" onDragStart={e => e.preventDefault()}>
      {projects.map(p => <Thumb key={p.id} project={p} onOpen={() => { if (!dragged.current) onOpen(p); dragged.current = false; }} />)}
    </div>
  );
}

const STEP = 1.8;   // screens of scrolling from one project to the next
const SETTLE = 0.5;  // 0: constant speed. 1: stops completely on each project.
const LIFT = 0.2;    // how far the project behind drifts up, in screens

/** Slides each project over the one before, slower than the page itself. It
 *  slows down when a project fills the screen, but never stops moving.
 *  Returns the index of the project in front. */
function useStack(section: React.RefObject<HTMLElement | null>, count: number, on: boolean) {
  const [front, setFront] = useState(0);
  const go = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    const el = section.current;
    if (!on || !el || !count) { setFront(0); return; }
    const stage = el.firstElementChild as HTMLElement;
    const items = [...stage.querySelectorAll<HTMLElement>('.hn-chapter')];
    const eased = (t: number) => t - (SETTLE * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
    let raf = 0;
    const apply = () => {
      raf = 0;
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      const p = Math.min(count - 1, Math.max(0, (top - el.getBoundingClientRect().top) / (stage.offsetHeight * STEP)));
      const at = Math.floor(p), moved = at + eased(p - at);
      items.forEach((item, i) => {
        const y = i > moved ? Math.min(1, i - moved) : -LIFT * Math.min(1, moved - i);
        item.style.transform = `translate3d(0, ${(y * 100).toFixed(3)}%, 0)`;
        item.style.visibility = i < at || i > at + 1 ? 'hidden' : '';
      });
      setFront(at);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(apply); };
    go.current = i => {
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top + i * stage.offsetHeight * STEP + 1, behavior: 'smooth' });
    };
    apply();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      items.forEach(item => { item.style.transform = item.style.visibility = ''; });
    };
  }, [section, count, on]);
  return { front, go };
}

/** Colours read from the covers of featured projects that have no measured look. */
function useCoverLooks(projects: ShowcaseProject[]) {
  const [looks, setLooks] = useState<Record<string, AutoLook>>({});
  const urls = projects.filter(p => !LOOKS[p.slug ?? ''] && p.imageUrl).map(p => p.imageUrl!).join('\n');
  useEffect(() => {
    let live = true;
    for (const url of urls ? urls.split('\n') : []) {
      coverLook(url).then(look => { if (live && look) setLooks(old => (old[url] ? old : { ...old, [url]: look })); });
    }
    return () => { live = false; };
  }, [urls]);
  return looks;
}

export function Work({ projects, categoryLabel, onOpen }: {
  projects: ShowcaseProject[];
  categoryLabel: (c: string) => string;
  onOpen: (list: ShowcaseProject[], index: number) => void;
}) {
  const t = useTexts().work;
  const { i18n } = useTranslation();
  const creditFor = useCredit();
  const playable = projects.filter(p => p.videoUrl?.trim());
  // The two icon sets have their own section further down.
  const chapters = playable.filter(p => p.featured && !/icons/.test(p.slug ?? '')).slice(0, 5);
  const others = playable.filter(p => !p.featured);
  const half = Math.ceil(others.length / 2);
  let card = 0;
  const list = useRef<HTMLElement>(null);
  const roomy = useMedia('(min-width: 900px) and (min-height: 560px)');
  const reduced = useReduced();
  const stacked = roomy && !reduced;
  const { front, go } = useStack(list, chapters.length, stacked);
  const coverLooks = useCoverLooks(chapters);
  const lookOf = (p: ShowcaseProject): Look => {
    if (LOOKS[p.slug ?? '']) return LOOKS[p.slug ?? ''];
    const auto = p.imageUrl ? coverLooks[p.imageUrl] : undefined;
    const fallback = CARDS[card++ % CARDS.length];
    return auto ? { layout: 'card', ...auto } : fallback;
  };

  return (
    <>
      <section ref={list} id="work" data-sec="work" className={`hn-chapters ${stacked ? 'is-stacked' : ''}`}
        style={stacked ? { '--screens': 1 + Math.max(0, chapters.length - 1) * STEP } as React.CSSProperties : undefined}>
        <div className="hn-chapters-stage" onFocus={e => {
          // Tabbing with the keyboard brings the project that has the focus on screen.
          if (!stacked || !e.target.matches(':focus-visible')) return;
          const i = [...e.currentTarget.querySelectorAll('.hn-chapter')].findIndex(c => c.contains(e.target));
          if (i >= 0 && i !== front) go.current(i);
        }}>
        <h2 className="sr-only">{t.title}</h2>
        {chapters.length === 0 && <div className="hn-chapter is-waiting" data-head="#4a2500" />}
        {chapters.map((p, i) => (
          <Chapter key={p.id + i18n.language} project={p} look={lookOf(p)}
            meta={[creditFor(p), categoriesOf(p).map(categoryLabel).join(', ')].filter(Boolean).join(' · ')}
            covered={stacked && i < front} ready={stacked && i <= front + 1} onOpen={() => onOpen(chapters, i)} />
        ))}
        </div>
      </section>
      <section className="hn-more" data-head="#15131f" data-sec="more">
        <div className="hn-more-head">
          <h2 className="hn-display">{t.more}</h2>
          <Link to="/projects" className="hn-link">{fill(t.all, { n: projects.length || '' })}<ArrowRight className="rtl:rotate-180" aria-hidden="true" /></Link>
        </div>
        {others.length > 0 && <>
          <Row projects={others.slice(0, half)} onOpen={p => onOpen(others, others.findIndex(o => o.id === p.id))} />
          <Row projects={others.slice(half)} back onOpen={p => onOpen(others, others.findIndex(o => o.id === p.id))} />
        </>}
      </section>
    </>
  );
}
