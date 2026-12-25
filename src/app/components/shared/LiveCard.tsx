// A card that answers the pointer: it lifts, leans towards the mouse, a light
// follows, its border comes alive, and one useful line slides out from behind it.
// The whole card is one click target, so the pointer is a hand all over it.
// Everything is in liveCard.css; with reduced motion only the light, border and line stay.
import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import './liveCard.css';

export function LiveCard({ children, onClick, accent = '168, 85, 247', note, className = '' }: {
  children: ReactNode; onClick?: () => void; accent?: string; /** Short fact for the buyer, shown above the card. */ note?: string; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--x', `${x * 100}%`);
    el.style.setProperty('--y', `${y * 100}%`);
    el.style.setProperty('--ry', `${(x - 0.5) * 7}deg`);
    el.style.setProperty('--rx', `${(0.5 - y) * 5}deg`);
  };
  const leave = () => ['--rx', '--ry'].forEach(v => ref.current?.style.removeProperty(v));
  return (
    <div ref={ref} className={`lc ${className}`} style={{ '--lc': accent } as CSSProperties} onPointerMove={move} onPointerLeave={leave} onClick={onClick}>
      <div className="lc-in">
        {note && <div className="lc-out"><span>{note}</span></div>}
        {children}
        <span className="lc-light" aria-hidden="true" />
        <span className="lc-ring" aria-hidden="true" />
      </div>
    </div>
  );
}
