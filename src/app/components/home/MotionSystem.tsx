// A small motion guideline to play with: duration, curve, the spacing it gives,
// interface parts using it, and the CSS to take away.
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { prefersReduced, useInView } from './hooks';
import { fill, useTexts } from './texts';

type Curve = [number, number, number, number];
type Preset = 'standard' | 'enter' | 'exit' | 'overshoot' | 'linear';
const PRESETS: Record<Preset, Curve> = {
  standard: [0.2, 0, 0, 1], enter: [0, 0, 0.2, 1], exit: [0.4, 0, 1, 1], overshoot: [0.34, 1.56, 0.64, 1], linear: [0, 0, 1, 1],
};
const NAMES = Object.keys(PRESETS) as Preset[];

// Graph: 0..1 on both axes, with room above and below for overshoot.
const W = 300, TOP = 138, H = 220, BOTTOM = 52, PAD = 14;
const gx = (x: number) => PAD + x * W;
const gy = (y: number) => TOP + (1 - y) * H;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number) => Math.round(v * 100) / 100;

/** Progress at time x on the curve. */
function at([x1, y1, x2, y2]: Curve, x: number) {
  const f = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (f(x1, x2, m) < x) lo = m; else hi = m; }
  return f(y1, y2, (lo + hi) / 2);
}

export function MotionSystem() {
  const t = useTexts().system;
  const section = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const inView = useInView(section, '-20% 0px');
  const [system] = useState(prefersReduced);
  const [curve, setCurve] = useState<Curve>(PRESETS.standard);
  const [ms, setMs] = useState(450);
  const [reduced, setReduced] = useState(system);
  const [on, setOn] = useState(true);
  const [copied, setCopied] = useState(false);
  const [drag, setDrag] = useState<0 | 1 | null>(null);

  // Goes back and forth while on screen. Visitors who asked for less movement
  // start it themselves.
  useEffect(() => {
    if (!inView || system) return;
    // Longer with the interface complete than with it empty.
    const timer = window.setTimeout(() => setOn(v => !v), ms + (on ? 2000 : 450));
    return () => window.clearTimeout(timer);
  }, [inView, system, ms, on]);

  // On touch screens only the two points hold the finger; anywhere else on the
  // graph scrolls the page. (React's own touch listeners cannot stop a scroll.)
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const hold = (e: TouchEvent) => { if ((e.target as Element).closest('.hn-handle')) e.preventDefault(); };
    el.addEventListener('touchstart', hold, { passive: false });
    return () => el.removeEventListener('touchstart', hold);
  }, []);

  const moveHandle = (i: 0 | 1, x: number, y: number) => setCurve(c => {
    const next: Curve = [...c];
    next[i * 2] = round(clamp(x, 0, 1));
    next[i * 2 + 1] = round(clamp(y, -0.2, 1.6));
    return next;
  });
  const onMove = (e: React.PointerEvent) => {
    if (drag === null || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const k = (W + PAD * 2) / r.width;
    moveHandle(drag, ((e.clientX - r.left) * k - PAD) / W, 1 - ((e.clientY - r.top) * k - TOP) / H);
  };
  const onKey = (i: 0 | 1) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const d = moves[e.key];
    if (!d) return;
    e.preventDefault();
    moveHandle(i, curve[i * 2] + d[0], curve[i * 2 + 1] + d[1]);
  };

  const ease = `cubic-bezier(${curve.join(', ')})`;
  const css = `:root {
  --motion-duration: ${ms}ms;
  --motion-ease: ${ease};
}

.moves {
  transition: transform
    var(--motion-duration)
    var(--motion-ease);
}

@media (prefers-reduced-motion: reduce) {
  .moves {
    transition: opacity 150ms linear;
  }
}`;
  const copy = () => navigator.clipboard?.writeText(css)
    .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); })
    .catch(() => { /* the code can still be selected */ });
  const preset = NAMES.find(k => PRESETS[k].every((v, i) => v === curve[i]));
  const [x1, y1, x2, y2] = curve;

  return (
    <section ref={section} className="hn-system" data-head="#1e1a5a" data-sec="system">
      <div className="hn-split">
        <h2 className="hn-display">{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="hn-lab">
        <div className="hn-lab-controls">
          <div className="hn-presets" role="group" aria-label={t.curve}>
            {NAMES.map(k => (
              <button key={k} type="button" aria-pressed={preset === k} onClick={() => { setCurve(PRESETS[k]); setOn(v => !v); }}>{t.presets[k]}</button>
            ))}
          </div>
          <svg ref={svg} viewBox={`0 0 ${W + PAD * 2} ${TOP + H + BOTTOM}`} className="hn-graph"
            onPointerMove={onMove} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
            {[0, 0.25, 0.5, 0.75, 1].map(v => (
              <path key={v} className="hn-grid-line" d={`M${gx(v)} ${gy(0)}V${gy(1)}M${gx(0)} ${gy(v)}H${gx(1)}`} />
            ))}
            <path className="hn-arm" d={`M${gx(0)} ${gy(0)}L${gx(x1)} ${gy(y1)}M${gx(1)} ${gy(1)}L${gx(x2)} ${gy(y2)}`} />
            <path className="hn-curve" d={`M${gx(0)} ${gy(0)}C${gx(x1)} ${gy(y1)} ${gx(x2)} ${gy(y2)} ${gx(1)} ${gy(1)}`} />
            {[0, 1].map(v => <rect key={v} x={gx(v) - 5} y={gy(v) - 5} width="10" height="10" className="hn-key" transform={`rotate(45 ${gx(v)} ${gy(v)})`} />)}
            {([0, 1] as const).map(i => (
              <g key={i} role="slider" tabIndex={0} className="hn-handle" aria-label={fill(t.handle, { n: i + 1 })}
                aria-valuenow={curve[i * 2 + 1]} aria-valuemin={-0.2} aria-valuemax={1.6} aria-valuetext={`${curve[i * 2]}, ${curve[i * 2 + 1]}`}
                onKeyDown={onKey(i)}
                onPointerDown={e => { svg.current?.setPointerCapture(e.pointerId); setDrag(i); }}>
                <circle cx={gx(curve[i * 2])} cy={gy(curve[i * 2 + 1])} r="22" fill="transparent" />
                <circle cx={gx(curve[i * 2])} cy={gy(curve[i * 2 + 1])} r="9" className="hn-knob" />
              </g>
            ))}
          </svg>
          <label className="hn-slider">
            <span>{t.duration}<output dir="ltr">{ms} ms</output></span>
            <input type="range" min={100} max={1200} step={10} value={ms} onChange={e => setMs(Number(e.target.value))} />
          </label>
          <button type="button" role="switch" aria-checked={reduced} className="hn-switch-row" onClick={() => setReduced(v => !v)}>
            <span>{t.reduced}</span><i data-on={reduced} />
          </button>
        </div>

        <div className="hn-lab-result" data-on={on} data-reduced={reduced} style={{ '--d': `${ms}ms`, '--e': ease } as React.CSSProperties}>
          <div className="hn-stage" aria-hidden="true">
            <div className="hn-toast hn-m"><b><Check /></b><span>{t.ui.toast}<small>{t.ui.toastSub}</small></span></div>
            <ul>{t.ui.rows.map((r, i) => <li key={r} className="hn-m" style={{ '--i': i } as React.CSSProperties}><b /><span>{r}</span></li>)}</ul>
            <div className="hn-stage-foot">
              <span className="hn-fake-toggle"><i><b className="hn-m" /></i>{t.ui.toggle}</span>
              <span className="hn-fake-btn"><span className="hn-m">{t.ui.button}</span><span className="hn-m"><Check />{t.ui.done}</span></span>
            </div>
          </div>
          <div className="hn-spacing" aria-hidden="true">
            <span>{t.spacing}</span>
            <div dir="ltr">
              {Array.from({ length: 13 }, (_, i) => <i key={i} style={{ left: `${at(curve, i / 12) * 72 + 10}%` }} />)}
              <b className="hn-m" />
            </div>
          </div>
          <button type="button" className="hn-again" onClick={() => setOn(v => !v)}><RotateCcw aria-hidden="true" />{t.play}</button>
        </div>

        <div className="hn-code">
          <button type="button" onClick={copy} aria-live="polite">{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? t.copied : t.copy}</button>
          <pre dir="ltr" tabIndex={0}><code>{css}</code></pre>
        </div>
      </div>
    </section>
  );
}
