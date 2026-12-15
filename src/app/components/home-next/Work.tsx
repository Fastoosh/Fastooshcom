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
import { prefersReduced } from './hooks';
import { fill, useTexts } from './texts';

interface Look {
  layout: 'corner' | 'full' | 'centre' | 'side' | 'card';
  bg: string; ink: string; head: string;
  /** The film's edges colour the whole section. */
  spill?: boolean;
  from?: number;
}

// Colours measured in each film. Any other featured project gets a framed card.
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

function Chapter({ project, look, meta, covered, onOpen }: { project: ShowcaseProject; look: Look; meta: string; covered: boolean; onOpen: () => void }) {
  const t = useTexts().work;
  const ref = useRef<HTMLElement>(null);
  const [name, ...rest] = project.title.split(/ [-–—] /);
  // Long names break into lines: the longest word, or half the name, sets the size.
  const len = Math.max(...name.split(' ').map(w => w.length), Math.ceil(name.length / 2));
  return (
    <article ref={ref} className={`hn-chapter is-${look.layout}`} data-head={look.head}
      style={{ background: look.bg, color: look.ink, '--len': len } as React.CSSProperties}>
      <div className="hn-chapter-title">
        <Kinetic as="h3" lines={[name]} />
        {rest.length > 0 && <p className="hn-chapter-tail">{rest.join(' - ')}</p>}
      </div>
      <button type="button" className="hn-chapter-film" data-cursor="play" onClick={onOpen} aria-label={fill(t.watch, { title: project.title })}>
        <Film guid={getBunnyVideoGuid(project.videoUrl)} cover={project.imageUrl} from={look.from} spill={look.spill ? ref : undefined} paused={covered} />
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

/** Index of the project in front. The ones before it are fully covered. */
function useFront(list: React.RefObject<HTMLElement | null>, count: number) {
  const [front, setFront] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const items = list.current?.querySelectorAll<HTMLElement>('.hn-chapter') ?? [];
      let at = 0;
      items.forEach((el, i) => {
        // Only pinned projects cover each other; on phones they follow one another.
        if (i && getComputedStyle(el).position === 'sticky' && el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top) + 4) at = i;
      });
      setFront(at);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', ask, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', ask); };
  }, [list, count]);
  return front;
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
  const front = useFront(list, chapters.length);

  return (
    <>
      <section ref={list} id="work" className="hn-chapters">
        <h2 className="sr-only">{t.title}</h2>
        {chapters.length === 0 && <div className="hn-chapter is-waiting" data-head="#4a2500" />}
        {chapters.map((p, i) => (
          <Chapter key={p.id + i18n.language} project={p} look={LOOKS[p.slug ?? ''] ?? CARDS[card++ % CARDS.length]}
            meta={[creditFor(p), categoriesOf(p).map(categoryLabel).join(', ')].filter(Boolean).join(' · ')}
            covered={i < front} onOpen={() => onOpen(chapters, i)} />
        ))}
      </section>
      <section className="hn-more" data-head="#15131f">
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
