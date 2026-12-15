import { useRef } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useInView, useMedia } from './hooks';
import { fill, useTexts } from './texts';

const SITES = [
  { key: 'smiletrip', name: 'SmileTrip Morocco', host: 'smiletripmorocco.com', url: 'https://www.smiletripmorocco.com/', h: 2146, drift: 0 },
  { key: 'laarifshop', name: 'Laarifshop', host: 'laarifshop.com', url: 'https://www.laarifshop.com/', h: 2198, drift: 110 },
  { key: 'fastoosh', name: 'Fastoosh', host: 'fastoosh.com', url: '/projects', h: 2386, drift: 50 },
] as const;

function Site({ site: s, progress, still }: { site: (typeof SITES)[number]; progress: MotionValue<number>; still: boolean }) {
  const t = useTexts().web;
  const y = useTransform(progress, [0, 1], [s.drift, -s.drift]);
  const body = (
    <>
      <span className="hn-browser">
        <span className="hn-browser-bar" dir="ltr"><i /><i /><i /><span>{s.host}</span></span>
        <span className="hn-browser-page"><img src={`/home/${s.key}.webp`} alt="" width={960} height={s.h} loading="lazy" decoding="async" /></span>
      </span>
      <span className="hn-site-name"><b>{s.name}{s.url.startsWith('http') && <ArrowUpRight aria-hidden="true" />}</b><span>{t.sites[s.key]}</span></span>
    </>
  );
  return (
    <motion.div className={`hn-site is-${s.key}`} style={still ? undefined : { y }}>
      {s.url.startsWith('http')
        ? <a href={s.url} target="_blank" rel="noopener noreferrer" data-cursor="open" aria-label={fill(t.visit, { name: s.name })}>{body}</a>
        : <Link to={s.url} data-cursor="open">{body}</Link>}
    </motion.div>
  );
}

/** Three sites in browser windows that scroll by themselves. */
export function WebDesign() {
  const t = useTexts().web;
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const still = useMedia('(prefers-reduced-motion: reduce), (max-width: 899px)');
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  return (
    <section ref={ref} className="hn-web" data-head="#1e1a5a" data-live={inView}>
      <div className="hn-split">
        <h2 className="hn-display">{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="hn-sites">
        {SITES.map(s => <Site key={s.key} site={s} progress={scrollYProgress} still={still} />)}
      </div>
    </section>
  );
}

const ROWS = [['Lina', '#f2557f'], ['Adam', '#31b6c4'], ['Sofia', '#f89f17']] as const;
const nth = (i: number, colour?: string) => ({ '--i': i, '--c': colour }) as React.CSSProperties;

export function Tools() {
  const t = useTexts().tools;
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, '-10% 0px');
  const see = <span className="hn-link">{t.see}<ArrowRight className="rtl:rotate-180" aria-hidden="true" /></span>;
  return (
    <section ref={ref} className="hn-tools" data-head="#0c3f43" data-live={inView}>
      <div className="hn-split">
        <h2 className="hn-display">{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="hn-tool-list">
        <Link to="/tools/fastoosh-data-automator" className="hn-tool" data-cursor="open">
          <span className="hn-demo hn-demo-data" aria-hidden="true">
            <span className="hn-sheet">
              <span><b>{t.cols[0]}</b><b>{t.cols[1]}</b></span>
              {ROWS.map(([n, c], i) => <span key={n} style={nth(i, c)}><span>{n}</span><span dir="ltr"><i /><span>{c}</span></span></span>)}
            </span>
            <span className="hn-outs">
              {ROWS.map(([n, c], i) => <span key={n} style={nth(i, c)}><i /><b>{n}</b></span>)}
            </span>
          </span>
          <span className="hn-tool-text"><h3>Data Automator</h3><p>{t.automator}</p>{see}</span>
        </Link>
        <Link to="/tools/cep-packager" className="hn-tool" data-cursor="open">
          <span className="hn-demo hn-demo-pack" aria-hidden="true">
            <span className="hn-steps">{t.steps.map((s, i) => <span key={s} style={nth(i)}><i><Check /></i>{s}</span>)}</span>
            <span className="hn-zxp" dir="ltr">.zxp</span>
          </span>
          <span className="hn-tool-text"><h3>CEP Packager</h3><p>{t.packager}</p>{see}</span>
        </Link>
      </div>
    </section>
  );
}
