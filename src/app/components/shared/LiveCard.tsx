// A card that answers the pointer: it lifts, leans towards the mouse, a light
// follows, its border comes alive, and small results slide out from behind it.
// The whole card is one click target, so the pointer is a hand all over it.
// Everything is in liveCard.css; with reduced motion only the light and border stay.
import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import './liveCard.css';

/** The three people of the homepage and the demo, then a few more. */
const COMPS = [['Lina', '#ffb000'], ['Adam', '#9d8bff'], ['Sofia', '#7fd6e2'], ['Yasmine', '#ff8fa3'], ['Omar', '#8ce0ae']] as const;

export type Results = { kind: 'comps'; count: number } | { kind: 'zxp' };

/** What a tool makes, shown behind its cards. */
export const resultsOf = (slug?: string, free?: boolean): Results | undefined =>
  slug === 'fastoosh-data-automator' ? { kind: 'comps', count: free ? 2 : 5 } : slug === 'cep-packager' ? { kind: 'zxp' } : undefined;

export function LiveCard({ children, onClick, accent = '168, 85, 247', results, className = '' }: {
  children: ReactNode; onClick?: () => void; accent?: string; results?: Results; className?: string;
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
  const minis = results?.kind === 'comps' ? COMPS.slice(0, results.count) : results ? [['.zxp', '#a78bfa'] as const] : [];
  return (
    <div ref={ref} className={`lc ${className}`} style={{ '--lc': accent } as CSSProperties} onPointerMove={move} onPointerLeave={leave} onClick={onClick}>
      <div className="lc-in">
        {minis.length > 0 && (
          <div className="lc-out" aria-hidden="true" dir="ltr">
            {minis.map(([name, colour], i) => {
              const off = i - (minis.length - 1) / 2;
              return <span key={name} style={{ '--i': i, '--c': colour, '--r': `${off * 5}deg`, '--dy': `${Math.abs(off) * 5}px` } as CSSProperties}>{name}</span>;
            })}
          </div>
        )}
        {children}
        <span className="lc-light" aria-hidden="true" />
        <span className="lc-ring" aria-hidden="true" />
      </div>
    </div>
  );
}
