// Says what a click does over films, links and handles. Elsewhere, and on touch
// screens, the normal cursor stays.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hasMouse } from './hooks';
import { useTexts } from './texts';
import { styleVars, useHomeStyle } from './homeStyle';

type Label = 'play' | 'drag' | 'open';

export function Cursor() {
  const t = useTexts().cursor;
  const homeStyle = useHomeStyle();
  const [mouse] = useState(hasMouse);
  const enabled = mouse && homeStyle.cursor?.on !== false;
  // It sits outside the page wrapper, so it takes the colours along.
  const all = styleVars(homeStyle);
  const vars = Object.fromEntries(['--sun', '--ink', '--cursor-bg', '--cursor-ink', '--cursor-size'].filter(k => all[k]).map(k => [k, all[k]]));
  const [label, setLabel] = useState<Label | null>(null);
  const last = useRef<Label>('play');
  const dot = useRef<HTMLDivElement>(null);
  if (label) last.current = label;

  useEffect(() => {
    if (!enabled) return;
    let x = 0, y = 0, current: Label | null = null;
    const look = () => {
      const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cursor]');
      const next = (under?.dataset.cursor as Label) ?? null;
      if (next !== current) { current = next; setLabel(next); }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      if (dot.current) dot.current.style.transform = `translate(${x}px, ${y}px)`;
      look();
    };
    const leave = () => { current = null; setLabel(null); };
    let raf = 0;
    const scroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; look(); }); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', scroll, { passive: true });
    document.documentElement.addEventListener('mouseleave', leave);
    document.documentElement.classList.add('hn-cursor-on');
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', scroll);
      document.documentElement.removeEventListener('mouseleave', leave);
      document.documentElement.classList.remove('hn-cursor-on');
      cancelAnimationFrame(raf);
    };
  }, [enabled]);

  if (!enabled) return null;
  return createPortal(
    <div ref={dot} className="hn-cursor" style={vars as React.CSSProperties} data-on={!!label} aria-hidden="true"><span>{t[label ?? last.current]}</span></div>,
    document.body,
  );
}
