// Every video of one project as thumbnails in their real shape (vertical,
// square, wide). In the side column on large screens they stack in two equal
// columns, like the gallery on the project page; below the player they fill
// rows of equal height. Either way mixed shapes leave no holes.
// Clicking one plays it in the player.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { getBunnyAutoThumbnailUrl, getBunnyVideoGuid } from '../../utils/videoProvider';
import { getStreamShape } from '../../utils/bunnyStream';
import { usePreviewTrigger, VideoPreview } from './VideoPreview';

const WIDE = 16 / 9;

/** Width / height per video, or null until all are known so tiles move only once. */
function useRatios(videos: string[]): number[] | null {
  const [ratios, setRatios] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all(videos.map(async url => {
      const guid = getBunnyVideoGuid(url);
      const s = guid ? await getStreamShape(guid) : null;
      return s ? s.width / s.height : WIDE;
    })).then(r => { if (live) setRatios(r); });
    return () => { live = false; };
    // The list is rebuilt on every parent render; only its content matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos.join('|')]);
  return ratios;
}

function Thumb({ url, label, ratio, placed, current, onPick }: {
  url: string; label: string; ratio: number;
  /** The shape is known, so the position is final. */
  placed: boolean;
  current: boolean; onPick: () => void;
}) {
  const { t } = useTranslation();
  const { ref, active, touch, handlers } = usePreviewTrigger<HTMLButtonElement>({ touchPlays: false });
  const guid = getBunnyVideoGuid(url);
  const [load, setLoad] = useState(false);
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
      className={`relative block min-w-0 rounded-xl overflow-hidden bg-white/10 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${current ? 'ring-2 ring-white' : ''}`}>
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
  const ratios = useRatios(videos);
  const [side, setSide] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setSide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Each video goes to whichever column is shorter so far: keeps the admin's
  // order from top to bottom and both columns about the same length.
  const columns = useMemo(() => {
    const cols: number[][] = [[], []];
    const heights = [0, 0];
    videos.forEach((_, i) => {
      const c = heights[1] < heights[0] - 0.01 ? 1 : 0;
      cols[c].push(i);
      heights[c] += 1 / (ratios?.[i] ?? WIDE) + 0.05;
    });
    return cols;
  }, [videos, ratios]);

  const thumb = (i: number) => (
    <Thumb key={videos[i]} url={videos[i]} ratio={ratios?.[i] ?? WIDE} placed={!!ratios}
      current={videos[i] === current} onPick={() => onPick(videos[i])}
      label={`${t('projects.showcase.play', { title })} (${i + 1}/${videos.length})`} />
  );

  if (side) {
    return (
      <div className="grid grid-cols-2 gap-2 items-start">
        {columns.map((col, c) => <div key={c} className="grid gap-2 min-w-0">{col.map(thumb)}</div>)}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-start gap-2 sm:gap-3 [--row:85px] sm:[--row:165px]">
      {videos.map((_, i) => thumb(i))}
      {/* Takes the spare room in the last row so its thumbnails aren't blown up. */}
      <span aria-hidden="true" className="h-0 basis-0" style={{ flexGrow: 999 }} />
    </div>
  );
}
