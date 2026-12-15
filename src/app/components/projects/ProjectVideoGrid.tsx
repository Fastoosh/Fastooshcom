// Every video of one project as thumbnails in their real shape (vertical,
// square, wide). Below the player they fill rows of equal height; in the side
// column on large screens they sit two wide or three vertical to a row.
// (wide, then square, then vertical, so mixed shapes leave no holes).
// Clicking one plays it in the player.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { getBunnyAutoThumbnailUrl, getBunnyVideoGuid } from '../../utils/videoProvider';
import { getStreamShape } from '../../utils/bunnyStream';
import { usePreviewTrigger, VideoPreview } from './VideoPreview';

function Thumb({ url, label, current, onPick }: { url: string; label: string; current: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const { ref, active, touch, handlers } = usePreviewTrigger({ touchPlays: false });
  const guid = getBunnyVideoGuid(url);
  const [ratio, setRatio] = useState(16 / 9);
  const [placed, setPlaced] = useState(!guid); // shape known, so the position is final
  const [load, setLoad] = useState(false);
  useEffect(() => {
    let live = true;
    if (guid) getStreamShape(guid).then(s => {
      if (!live) return;
      if (s) setRatio(s.width / s.height);
      setPlaced(true);
    });
    return () => { live = false; };
  }, [guid]);
  // Thumbnails on screen download first; the rest follow once those are done.
  useEffect(() => {
    if (!placed || load || !ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setLoad(true); });
    io.observe(ref.current);
    const rest = window.setTimeout(() => setLoad(true), 3000);
    return () => { io.disconnect(); window.clearTimeout(rest); };
  }, [placed, load, ref]);

  return (
    <button ref={ref} type="button" onClick={onPick} {...handlers} aria-label={label} aria-current={current || undefined}
      // Width and growth follow the shape, so each row fills up at one height.
      style={{ aspectRatio: ratio, flexGrow: ratio, flexBasis: `calc(var(--row) * ${ratio})` }}
      className={`relative min-w-0 ${ratio < 0.7 ? 'lg:col-span-2 lg:order-2' : ratio < 1.4 ? 'lg:col-span-3 lg:order-1' : 'lg:col-span-3'} rounded-xl overflow-hidden bg-white/10 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${current ? 'ring-2 ring-white' : ''}`}>
      {load && <VideoPreview guid={guid} cover={getBunnyAutoThumbnailUrl(url) ?? ''} active={active && !current} once={touch} />}
      {current
        ? <span className="absolute inset-0 bg-black/60 flex items-center justify-center text-center text-xs font-medium p-2">{t('projects.showcase.nowPlaying')}</span>
        : <span className="absolute bottom-2 end-2 w-7 h-7 rounded-full bg-black/70 flex items-center justify-center"><Play className="w-3 h-3 fill-current" aria-hidden="true" /></span>}
    </button>
  );
}

export function ProjectVideoGrid({ videos, title, current, onPick }: {
  videos: string[];
  title: string;
  current: string;
  onPick: (url: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-start gap-2 sm:gap-3 [--row:85px] sm:[--row:165px] lg:grid lg:grid-cols-6 lg:grid-flow-row-dense lg:gap-2">
      {videos.map((url, i) => (
        <Thumb key={url} url={url} current={url === current} onPick={() => onPick(url)}
          label={`${t('projects.showcase.play', { title })} (${i + 1}/${videos.length})`} />
      ))}
      {/* Takes the spare room in the last row so its thumbnails aren't blown up. */}
      <span aria-hidden="true" className="h-0 basis-0 lg:hidden" style={{ flexGrow: 999 }} />
    </div>
  );
}
