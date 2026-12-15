// Ten years drawn like an After Effects timeline. Scrolling moves the playhead;
// it can also be dragged or moved with the keyboard.
import { useEffect, useRef, useState } from 'react';
import { useTexts } from './texts';

const FIRST = 2016, LAST = 2027; // LAST is the end of 2026
const SPAN = LAST - FIRST;
const LAYERS = [
  { key: 'cop', name: 'COP22', from: 2016, to: 2017, colour: '#8fc7e8' },
  { key: 'vadela', name: 'Vadela', from: 2017, to: 2025, colour: '#f2557f' },
  { key: 'technocratie', name: 'Technocratie', from: 2019, to: 2024, colour: '#f89f17' },
  { key: 'fastoosh', name: 'Fastoosh', from: 2021, to: LAST, colour: '#a78bfa' },
  { key: 'afd', name: 'AFD', from: 2022, to: LAST, colour: '#5fd0c5' },
  { key: 'bluelions', name: 'BlueLions', from: 2022, to: 2025, colour: '#6f9cff' },
  { key: 'careem', name: 'Careem', from: 2024, to: 2026, colour: '#4be08b' },
] as const;
const BRANDS = ['General Electric', 'Crédit du Maroc', 'Gartner', 'UNICEF', 'Careem', 'Nestlé', 'Total', 'BIC', 'LG', 'JTI', 'Elancyl', 'AFD', 'OpenSesame', 'CDG Capital'];
const keep = (v: number) => Math.min(1, Math.max(0, v));

export function Years() {
  const t = useTexts().years;
  const section = useRef<HTMLElement>(null);
  const run = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const [time, setTime] = useState(0); // 0..1 over the whole timeline

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      if (!run.current || !track.current || held.current) return;
      const r = run.current.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      const b = track.current.getBoundingClientRect();
      // Pinned: the whole stay. Otherwise: while the timeline crosses the screen.
      const stay = r.height - innerHeight;
      setTime(keep((stay > 200 && innerWidth >= 900 ? -r.top / stay : (innerHeight * 0.85 - b.top) / (innerHeight * 0.65)) * 1.1));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask); };
  }, []);

  const scrub = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    const rtl = getComputedStyle(track.current!).direction === 'rtl';
    setTime(keep((rtl ? r.right - e.clientX : e.clientX - r.left) / r.width));
  };
  const year = Math.min(LAST - 1, FIRST + Math.floor(time * SPAN));

  return (
    <section ref={section} className="hn-years" data-head="#1b1b20">
      <div ref={run} className="hn-years-run">
        <div className="hn-years-stage">
          <div className="hn-years-head">
            <h2 className="hn-display">{t.title}</h2>
            <span className="hn-year hn-display" aria-hidden="true" dir="ltr">{year}</span>
          </div>
          <div className="hn-timeline">
            <div className="hn-ruler" aria-hidden="true">
              {Array.from({ length: SPAN }, (_, i) => <span key={i} style={{ insetInlineStart: `${(i / SPAN) * 100}%` }}>{FIRST + i}</span>)}
            </div>
            <ul>
              {LAYERS.map(l => {
                const s = (l.from - FIRST) / SPAN, e = (l.to - FIRST) / SPAN;
                return (
                  <li key={l.key} data-on={time >= s} style={{ '--c': l.colour } as React.CSSProperties}>
                    <div className="hn-layer-name"><b>{l.name}</b><span>{t.roles[l.key]}</span><span className="sr-only">{l.from} – {l.to === LAST ? t.now : l.to - 1}</span></div>
                    <div className="hn-layer-track" aria-hidden="true">
                      <div style={{ insetInlineStart: `${s * 100}%`, width: `${(e - s) * 100}%` }}><i style={{ transform: `scaleX(${keep((time - s) / (e - s))})` }} /></div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div ref={track} className="hn-scrub" data-cursor="drag"
              onPointerDown={e => { if (e.pointerType !== 'mouse') return; held.current = true; e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }}
              onPointerMove={e => { if (held.current) scrub(e); }}
              onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}>
              <div className="hn-playhead" role="slider" tabIndex={0} aria-label={t.drag} aria-valuemin={FIRST} aria-valuemax={LAST - 1} aria-valuenow={year}
                style={{ insetInlineStart: `${time * 100}%` }}
                onKeyDown={e => {
                  const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
                  if (d) { e.preventDefault(); setTime(v => keep(v + d / SPAN)); }
                }} />
            </div>
          </div>
        </div>
      </div>
      <div className="hn-brands">
        <h3>{t.brands}</h3>
        <p className="hn-display" dir="ltr">{BRANDS.map(b => <span key={b}>{b} </span>)}</p>
      </div>
    </section>
  );
}
