// The home page showreel. With a thumbnail (Admin → Home → Showreel) the image
// covers the player until the video really plays, so visitors never see a black
// box, and clicking it starts the video with sound.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { detectVideoProvider, getBunnyEmbedUrl } from '../../utils/videoProvider';
import { trackableKind, useVideoWatchTracking } from '../../hooks/useVideoWatchTracking';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { trackEvent } from '../../contexts/TrackingContext';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

type StartMode = 'muted' | 'sound' | 'none';

function playerUrl(url: string, start: StartMode): string {
  switch (detectVideoProvider(url)) {
    case 'youtube': {
      const id = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{6,})/i)?.[1];
      if (!id) return url;
      return `https://www.youtube.com/embed/${id}?enablejsapi=1${start === 'sound' ? '&autoplay=1' : ''}&origin=${encodeURIComponent(window.location.origin)}`;
    }
    case 'vimeo': {
      const id = url.split('vimeo.com/')[1]?.split('?')[0]?.split('/').pop();
      return id ? `https://player.vimeo.com/video/${id}${start === 'sound' ? '?autoplay=1' : ''}` : url;
    }
    case 'bunny': {
      // Always the iframe.mediadelivery.net/embed player: the
      // player.mediadelivery.net/play page (a link Bunny also hands out) never
      // reports play/pause to the site, so the showreel recorded nothing.
      // Browsers only allow autoplay before a click when the video is muted.
      const params = new URLSearchParams({
        autoplay: String(start !== 'none'),
        muted:    String(start === 'muted'),
        loop:     'false',
        preload:  'true',
      });
      return `${getBunnyEmbedUrl(url)}?${params}`;
    }
    default:
      return url;
  }
}

const postView = (body: Record<string, unknown>) => {
  fetch(`${API_BASE}/showreel/video-view`, {
    method:    'POST',
    headers:   { Authorization: `Bearer ${publicAnonKey}`, 'Content-Type': 'application/json' },
    body:      JSON.stringify(body),
    keepalive: true,
  }).catch(err => console.warn('[ShowreelTrack] send failed:', err));
};

interface Props {
  url: string;
  thumbnail?: string;
  /** Start muted on page load. Off: wait for the visitor to press play. */
  autoplay?: boolean;
  /** Opened by a click (in a pop-up, for example): start at once, with sound. */
  withSound?: boolean;
}

export function Showreel({ url, thumbnail, autoplay = true, withSound = false }: Props) {
  const { t } = useTranslation();
  const kind = trackableKind(url);
  // Only Bunny and uploaded files start by themselves here; Vimeo and YouTube
  // have always waited for a click.
  const autoStarts = autoplay && (kind === 'bunny' || kind === 'direct');

  const [clicked, setClicked] = useState(withSound);
  const [playing, setPlaying] = useState(false);
  const [showPlay, setShowPlay] = useState(!autoStarts);
  const [thumbFailed, setThumbFailed] = useState(false);
  const playerRef = useRef<HTMLIFrameElement | HTMLVideoElement>(null);
  const viewSent = useRef(false);
  // Opened by a click (the pop-up): that click is the visitor pressing play.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (withSound) trackEvent('showreel_play'); }, []);

  // While an autoplaying video loads, hold the play button back for a moment.
  // It appears when the browser blocked autoplay (low power mode, for example).
  useEffect(() => {
    if (!autoStarts) return;
    const timer = window.setTimeout(() => setShowPlay(true), 4000);
    return () => window.clearTimeout(timer);
  }, [autoStarts]);

  const cover = !!thumbnail && !thumbFailed && !clicked && !playing;
  const mounted = autoStarts || clicked || !thumbnail || thumbFailed;
  const start: StartMode = clicked ? 'sound' : autoStarts ? 'muted' : 'none';
  const src = playerUrl(url, start);

  // (showreel_play is recorded only when the visitor presses play, not on autoplay.)
  // A view on first real play, watch time only while on screen, and one
  // "stayed" once it was watched ≥5s on screen.
  useVideoWatchTracking({
    elementRef: playerRef,
    kind,
    enabled:    mounted,
    bindKey:    src,
    onView:     () => {
      setPlaying(true);
      if (viewSent.current) return; // pressing play after autoplay is the same visit
      viewSent.current = true;
      postView({ addView: true, watchSeconds: 0 });
    },
    onWatch:    (secs, engaged) => postView({ addView: false, watchSeconds: secs, engaged }),
  });

  return (
    <div className="relative w-full h-full bg-black">
      {mounted && (kind === 'direct' ? (
        <video
          key={src + start}
          ref={playerRef as RefObject<HTMLVideoElement>}
          src={src}
          className="w-full h-full"
          controls
          playsInline
          autoPlay={start !== 'none'}
          muted={start === 'muted'}
        />
      ) : (
        <iframe
          key={src}
          ref={playerRef as RefObject<HTMLIFrameElement>}
          src={src}
          className="w-full h-full"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          title="Fastoosh Showreel"
        />
      ))}
      {cover && (
        <button
          type="button"
          onClick={() => { trackEvent('showreel_play'); setClicked(true); }}
          aria-label={t('home.playShowreel')}
          className="group absolute inset-0 w-full h-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-purple-400"
        >
          <img
            src={thumbnail}
            alt=""
            className="w-full h-full object-cover"
            onError={() => setThumbFailed(true)}
          />
          {showPlay && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
              <span className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-black/60 border border-white/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Play className="w-7 h-7 md:w-8 md:h-8 text-white fill-white ml-1" />
              </span>
            </span>
          )}
        </button>
      )}
    </div>
  );
}
