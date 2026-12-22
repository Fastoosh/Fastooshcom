// The Grapevine and Proxley animations on the same white as the clips, so only
// the drawings show. They grow near the mouse, play on hover, and take turns
// playing when nobody touches them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getBunnyVideoGuid } from '../../utils/videoProvider';
import type { ShowcaseProject } from '../projects/ProjectShowcase';
import { clipUrl } from './Film';
import { canAutoplay, hasMouse, useInView } from './hooks';
import { fill, useTexts } from './texts';

function play(v: HTMLVideoElement | null | undefined) {
  if (!v || (!v.paused && !v.ended)) return;
  v.currentTime = 0;
  v.play().catch(() => { /* blocked: the finished drawing stays */ });
}

export function Icons({ projects }: { projects: ShowcaseProject[] }) {
  const guids = useMemo(() => [...new Set(projects
    .filter(p => /icons/.test(p.slug ?? ''))
    .flatMap(p => [p.videoUrl, ...(p.screenshots ?? [])])
    .map(u => getBunnyVideoGuid(u)).filter((g): g is string => !!g))].slice(0, 18), [projects]);
  return guids.length ? <IconGrid guids={guids} /> : null;
}

function IconGrid({ guids }: { guids: string[] }) {
  const t = useTexts().icons;
  const grid = useRef<HTMLDivElement>(null);
  const near = useInView(grid, '80% 0px', true);
  const inView = useInView(grid, '-15% 0px');
  const hovering = useRef(false);
  const [mouse] = useState(hasMouse);

  useEffect(() => {
    if (!inView || !canAutoplay()) return;
    let i = 0;
    const next = () => {
      if (hovering.current || !grid.current) return;
      const all = grid.current.querySelectorAll('video');
      play(all[(i++ * 7) % all.length]); // jumps of 7 spread them over the grid
    };
    next();
    const timer = window.setInterval(next, 650);
    return () => window.clearInterval(timer);
  }, [inView]);

  // Icons swell with the distance to the pointer.
  useEffect(() => {
    const el = grid.current;
    if (!el || !mouse || !canAutoplay()) return;
    let raf = 0, x = 0, y = 0;
    const apply = () => {
      raf = 0;
      for (const b of Array.from(el.children) as HTMLElement[]) {
        const r = b.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) / (r.width * 1.7);
        const k = hovering.current ? Math.max(0, 1 - d) : 0;
        b.style.setProperty('--k', (k * k * (3 - 2 * k)).toFixed(3));
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(apply); };
    const move = (e: PointerEvent) => { hovering.current = true; x = e.clientX; y = e.clientY; ask(); };
    const leave = () => { hovering.current = false; ask(); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [mouse]);

  return (
    <section className="hn-icons" data-head="#17152b" data-sec="icons">
      <div className="hn-split">
        <h2 className="hn-display">{t.title}</h2>
        <p>{t.text} {mouse ? t.hintMouse : t.hintTouch}</p>
      </div>
      <div ref={grid} className="hn-icon-grid">
        {guids.map((g, i) => (
          <button key={g} type="button" aria-label={fill(t.icon, { n: i + 1 })}
            onPointerEnter={e => { if (e.pointerType === 'mouse') play(e.currentTarget.querySelector('video')); }}
            onClick={e => play(e.currentTarget.querySelector('video'))}>
            {near && (
              <video src={clipUrl(g, 360)} muted playsInline preload="auto" aria-hidden="true" tabIndex={-1}
                // At rest they show their last frame: the finished drawing.
                onLoadedMetadata={e => { const v = e.currentTarget; v.muted = true; if (v.paused) v.currentTime = Math.max(0, v.duration - 0.08); }} />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
