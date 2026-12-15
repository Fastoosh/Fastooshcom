// Headline first; the showreel sits small beside the text and grows to fill the
// screen as the visitor scrolls. One click opens it with sound.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, useScroll, useTransform } from 'motion/react';
import { Play, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getBunnyAutoThumbnailUrl, getBunnyVideoGuid } from '../../utils/videoProvider';
import { Showreel } from '../home/Showreel';
import { Film } from './Film';
import { Kinetic } from './Kinetic';
import { useMedia } from './hooks';
import { useTexts } from './texts';

export function Hero({ reelUrl, reelCover }: { reelUrl?: string; reelCover?: string }) {
  const t = useTexts().hero;
  const { t: site, i18n } = useTranslation();
  const rtl = i18n.language === 'ar';
  const roomy = useMedia('(min-width: 900px) and (min-height: 560px) and (orientation: landscape)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const pinned = roomy && !reduced;
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [small, setSmall] = useState({ scale: 0.42, gap: 40 });

  // The small film takes the space left under the headline.
  useEffect(() => {
    if (!pinned || !stage.current || !text.current) return;
    const fit = () => {
      const { width, height } = stage.current!.getBoundingClientRect();
      const gap = Math.max(24, width * 0.028);
      const free = height - text.current!.offsetHeight - gap * 1.6;
      setSmall({ scale: Math.min(0.5, Math.max(0.26, free / height)), gap });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage.current);
    ro.observe(text.current);
    return () => ro.disconnect();
  }, [pinned, i18n.language]);

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const p = useTransform(scrollYProgress, v => { const x = Math.min(1, v / 0.7); return x * x * (3 - 2 * x); });
  const scale = useTransform(p, v => small.scale + (1 - small.scale) * v);
  const x = useTransform(p, v => (1 - v) * small.gap * (rtl ? 1 : -1));
  const y = useTransform(p, v => (1 - v) * -small.gap);
  const radius = useTransform(p, v => `${((1 - v) * 18) / (small.scale + (1 - small.scale) * v)}px`);
  const fade = useTransform(p, [0.15, 0.6], [1, 0]);
  const rise = useTransform(p, v => v * -60);

  const guid = getBunnyVideoGuid(reelUrl);
  const film = (
    <button type="button" className="hn-reel" data-cursor="play" onClick={() => setOpen(true)} aria-label={site('home.playShowreel')} disabled={!reelUrl}>
      <Film key={guid ?? 'none'} guid={guid} cover={reelCover || (reelUrl && getBunnyAutoThumbnailUrl(reelUrl)) || undefined} height={roomy ? 720 : 480} from={0.17} />
    </button>
  );

  return (
    <section ref={section} className={`hn-hero ${pinned ? 'is-pinned' : ''}`} data-head="#1e1a5a">
      <div ref={stage} className="hn-hero-stage">
        <motion.div ref={text} className="hn-hero-title" style={pinned ? { y: rise } : undefined}>
          <Kinetic as="h1" lines={t.lines} />
        </motion.div>
        <motion.div className="hn-hero-text" style={pinned ? { opacity: fade } : undefined}>
          <p>{t.sub}</p>
          <div className="hn-actions">
            <Link to="/work-with-us" className="hn-btn">{t.start}</Link>
            <a href="#work" className="hn-link">{t.work}</a>
          </div>
        </motion.div>
        {pinned
          ? <motion.div className="hn-hero-film" style={{ scale, x, y, borderRadius: radius, transformOrigin: rtl ? 'left bottom' : 'right bottom' }}>{film}</motion.div>
          : <div className="hn-hero-film">{film}</div>}
        {reelUrl && !pinned && (
          <button type="button" className="hn-reel-tag" onClick={() => setOpen(true)}><Play aria-hidden="true" />{t.reel}</button>
        )}
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="hn-dialog-back" />
          <Dialog.Content className="hn-dialog" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{t.reelTitle}</Dialog.Title>
            {reelUrl && <Showreel url={reelUrl} thumbnail={reelCover} withSound />}
            <Dialog.Close className="hn-dialog-close" aria-label={site('projects.showcase.close')}><X aria-hidden="true" /></Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
