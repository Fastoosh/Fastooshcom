// Showreel settings inside Admin → Home → Hero: the video (Bunny library,
// new upload, or any link) and its thumbnail (a frame of the video or an image).
// The dialogs load on demand: the public home page shares this module's parent.
import { lazy, Suspense, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, ImageIcon, ListVideo, Loader2, Scissors, Trash2, Upload, UploadCloud, Video } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { dataUrlToFile, fetchImageBlob, isEmbeddedImage, uploadCover } from '../../utils/uploadImage';
import { detectVideoProvider, getBunnyAutoThumbnailUrl, getBunnyEmbedUrl, getBunnyVideoGuid } from '../../utils/videoProvider';

const BunnyPicker = lazy(() => import('./BunnyPicker').then(m => ({ default: m.BunnyPicker })));
const BunnyUploader = lazy(() => import('./BunnyUploader').then(m => ({ default: m.BunnyUploader })));
const VideoThumbnailCapture = lazy(() => import('./VideoThumbnailCapture').then(m => ({ default: m.VideoThumbnailCapture })));

interface ShowreelValue {
  showreelUrl: string;
  showreelThumbnail?: string;
  showreelAutoplay?: boolean;
}

interface Props {
  value: ShowreelValue;
  onChange: (patch: Partial<ShowreelValue>) => void;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Copy an image link into site storage, so it is small and public. */
async function storeImageUrl(url: string): Promise<string> {
  const blob = await fetchImageBlob(url);
  return uploadCover(new File([blob], 'showreel.jpg', { type: blob.type || 'image/jpeg' }));
}

export function ShowreelField({ value, onChange }: Props) {
  const [dialog, setDialog] = useState<'pick' | 'upload' | 'frame' | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const url = value.showreelUrl || '';
  const thumbnail = value.showreelThumbnail || '';
  const provider = detectVideoProvider(url);
  const canAutoplay = provider === 'bunny' || provider === 'direct';

  const chooseVideo = async (newUrl: string, title: string) => {
    setDialog(null);
    const sameVideo = !!getBunnyVideoGuid(newUrl) && getBunnyVideoGuid(newUrl) === getBunnyVideoGuid(url);
    if (sameVideo && thumbnail) { setMessage({ ok: true, text: `"${title}" is already the showreel.` }); return; }
    // The old thumbnail shows the old video, so start from the new one's.
    onChange({ showreelUrl: newUrl, showreelThumbnail: '' });
    setMessage(null);
    setBusy(true);
    try {
      const auto = getBunnyAutoThumbnailUrl(newUrl);
      if (!auto) throw new Error('No automatic thumbnail.');
      onChange({ showreelThumbnail: await storeImageUrl(auto) });
      setMessage({ ok: true, text: `"${title}" selected with its Bunny thumbnail. Click "Save all changes" to publish it.` });
    } catch {
      setMessage({ ok: true, text: `"${title}" selected. Bunny has no thumbnail for it yet: choose one below, then save.` });
    } finally {
      setBusy(false);
    }
  };

  const applyThumbnail = async (load: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      onChange({ showreelThumbnail: await load() });
      setMessage({ ok: true, text: 'Thumbnail ready. Click "Save all changes" to publish it.' });
    } catch (err) {
      setMessage({ ok: false, text: `The thumbnail was not changed. ${errorText(err)}` });
    } finally {
      setBusy(false);
    }
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (file) applyThumbnail(() => uploadCover(file));
  };

  return (
    <div className="p-4 bg-white/5 rounded-xl border border-white/10 space-y-4">
      <div className="flex items-center gap-2">
        <Video className="w-4 h-4 text-purple-400" />
        <span className="text-white/70 text-sm font-medium">Showreel Video</span>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2 flex-wrap">
          <Input
            value={url}
            onChange={e => onChange({ showreelUrl: e.target.value })}
            aria-label="Showreel video link"
            placeholder="Choose from Bunny, or paste a Bunny, Vimeo or YouTube link"
            className="bg-black/40 border-white/10 text-white text-sm flex-1 min-w-[240px]"
          />
          <Button type="button" disabled={busy} onClick={() => setDialog('pick')} className="bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300">
            <ListVideo className="w-4 h-4 mr-1.5" />Browse Bunny
          </Button>
          <Button type="button" disabled={busy} onClick={() => setDialog('upload')} className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white font-semibold">
            <UploadCloud className="w-4 h-4 mr-1.5" />Upload to Bunny
          </Button>
        </div>
      </div>

      <div className="flex gap-4 flex-col sm:flex-row">
        <div className="relative w-full sm:w-56 aspect-video shrink-0 rounded-lg overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center">
          {thumbnail
            ? <img src={thumbnail} alt="Showreel thumbnail" className="w-full h-full object-cover" />
            : <span className="text-white/30 text-xs flex flex-col items-center gap-1.5"><ImageIcon className="w-5 h-5" />No thumbnail</span>}
          {busy && <span className="absolute inset-0 bg-black/60 flex items-center justify-center"><Loader2 className="w-5 h-5 text-white animate-spin" /></span>}
        </div>
        <div className="space-y-3 flex-1">
          <div className="flex gap-2 flex-wrap">
            <Button type="button" disabled={busy || provider === 'unknown'} onClick={() => setDialog('frame')} className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white">
              <Scissors className="w-4 h-4 mr-1.5" />Choose a frame
            </Button>
            <Button type="button" disabled={busy} onClick={() => document.getElementById('showreelThumbUpload')?.click()} className="bg-white/10 hover:bg-white/20 text-white">
              <Upload className="w-4 h-4 mr-1.5" />Upload image
            </Button>
            <input id="showreelThumbUpload" type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} className="hidden" />
            {thumbnail && (
              <Button type="button" disabled={busy} onClick={() => { onChange({ showreelThumbnail: '' }); setMessage(null); }} className="bg-transparent hover:bg-red-500/10 text-red-300">
                <Trash2 className="w-4 h-4 mr-1.5" />Remove
              </Button>
            )}
          </div>
          {canAutoplay && (
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={value.showreelAutoplay !== false}
                onChange={e => onChange({ showreelAutoplay: e.target.checked })}
                className="accent-purple-500 mt-0.5"
              />
              <span className="text-white/60 text-xs leading-relaxed">
                Start automatically, without sound. Turn it off to show the thumbnail with a play button; the video then starts with sound.
              </span>
            </label>
          )}
        </div>
      </div>

      {message && (
        <p role="status" className={`text-xs flex items-start gap-1.5 ${message.ok ? 'text-green-400' : 'text-red-400'}`}>
          {message.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
          {message.text}
        </p>
      )}

      {dialog && createPortal(
        <Suspense fallback={null}>
          {dialog === 'pick' && <BunnyPicker onSelect={chooseVideo} onClose={() => setDialog(null)} selectedUrls={url ? [getBunnyEmbedUrl(url)] : []} />}
          {dialog === 'upload' && <BunnyUploader onSelect={chooseVideo} onClose={() => setDialog(null)} />}
          {dialog === 'frame' && (
            <VideoThumbnailCapture
              videoUrl={getBunnyEmbedUrl(url)}
              cropAspect={16 / 9}
              applyLabel="Use as showreel thumbnail"
              onApply={(frames, i) => {
                const frame = i === null ? null : frames[i];
                if (frame) applyThumbnail(() => (isEmbeddedImage(frame) ? uploadCover(dataUrlToFile(frame, 'showreel')) : storeImageUrl(frame)));
              }}
              onClose={() => setDialog(null)}
            />
          )}
        </Suspense>,
        document.body,
      )}
    </div>
  );
}
