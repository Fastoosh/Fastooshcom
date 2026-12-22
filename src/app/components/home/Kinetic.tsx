// A heading whose letters widen near the pointer, and in a wave when it arrives
// on screen. Arabic letters join, so there the whole word gets lighter instead.
import { useEffect, useRef } from 'react';
import { motionFlags, prefersReduced } from './hooks';
import { arabicFont, displayFont, useHomeStyle } from './homeStyle';

export function Kinetic({ lines, as: Tag = 'h2', className = '', style }: {
  lines: string[]; as?: 'h1' | 'h2' | 'h3'; className?: string; style?: React.CSSProperties;
}) {
  // By script, not language: brand names stay Latin on the Arabic page.
  const arabic = /[\u0600-\u06ff]/.test(lines.join(''));
  const ref = useRef<HTMLHeadingElement>(null);
  const key = lines.join('|');
  // The font chosen in Admin → Style: its width axis, or its weight, moves.
  const homeStyle = useHomeStyle();
  const font = arabic ? arabicFont(homeStyle) : displayFont(homeStyle);
  const { axis, rest: REST, near: NEAR } = font;

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced() || !motionFlags.headings) return;
    const waveMs = 1100 / motionFlags.speed;
    const parts = [...el.querySelectorAll<HTMLElement>('[data-k]')];
    const now = parts.map(() => 0);
    let at: { x: number; y: number }[] = [];
    let box = { left: 0, width: 1, em: 1 };
    let pointer: { x: number; y: number } | null = null;
    let wave = -1; // when the wave started, in ms
    let frame = 0;
    let visible = false;

    // Positions at rest, relative to the heading, so widening never feeds back.
    const measure = () => {
      const r = el.getBoundingClientRect();
      at = parts.map(p => { const b = p.getBoundingClientRect(); return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top }; });
      box = { left: r.left, width: r.width, em: parseFloat(getComputedStyle(el).fontSize) };
    };
    const tick = (t: number) => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const px = pointer && { x: pointer.x - r.left, y: pointer.y - r.top };
      let moving = false;
      const waveX = wave < 0 ? null : ((t - wave) / waveMs) * (box.width + box.em * 3) - box.em * 1.5;
      if (waveX !== null && waveX > box.width + box.em * 1.5) wave = -1;
      parts.forEach((p, i) => {
        let target = 0;
        if (px) target = Math.max(0, 1 - Math.hypot(at[i].x - px.x, (at[i].y - px.y) * 1.2) / (box.em * 1.15));
        if (waveX !== null) {
          const x = arabic ? box.width - at[i].x : at[i].x;
          target = Math.max(target, Math.max(0, 1 - Math.abs(x - waveX) / (box.em * 1.4)));
        }
        target = target * target * (3 - 2 * target);
        const next = now[i] + (target - now[i]) * 0.16;
        if (Math.abs(target - next) > 0.004) moving = true;
        now[i] = Math.abs(next) < 0.004 ? 0 : next;
        const v = REST + (NEAR - REST) * now[i];
        if (axis === 'wght') p.style.fontWeight = now[i] ? String(Math.round(v)) : '';
        else p.style.fontVariationSettings = now[i] ? `'wdth' ${v.toFixed(1)}` : '';
      });
      if ((moving || wave >= 0) && visible) frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame && visible) frame = requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !visible) return;
      const r = el.getBoundingClientRect();
      const near = e.clientY > r.top - box.em && e.clientY < r.bottom + box.em;
      if (!near && !pointer) return;
      pointer = near ? { x: e.clientX, y: e.clientY } : null;
      wake();
    };
    const io = new IntersectionObserver(([e]) => {
      const arrived = e.isIntersecting && !visible;
      visible = e.isIntersecting;
      if (arrived) { wave = performance.now() + 150; wake(); }
    }, { threshold: 0.35 });

    measure();
    document.fonts?.ready.then(() => { if (now.every(v => v === 0)) measure(); });
    const ro = new ResizeObserver(() => { if (now.every(v => v === 0)) measure(); });
    ro.observe(el);
    io.observe(el);
    window.addEventListener('pointermove', move, { passive: true });
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('pointermove', move); };
  }, [key, arabic, axis, REST, NEAR]);

  return (
    <Tag ref={ref} dir={arabic ? undefined : 'ltr'} className={`hn-display ${className}`} style={style}>
      <span className="sr-only">{lines.join(' ')}</span>
      {lines.map((line, l) => (
        <span key={line} className="hn-line" data-line={l} aria-hidden="true">
          {line.split(' ').map((word, w, all) => (
            <span key={w}>
              <span className="hn-word" {...(arabic ? { 'data-k': '' } : {})}>
                {arabic ? word : [...word].map((c, i) => <span key={i} data-k="">{c}</span>)}
              </span>
              {w < all.length - 1 || l < lines.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}
