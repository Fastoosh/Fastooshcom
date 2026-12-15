// Shown in Admin → Projects while some covers are still stored as base64 text
// inside the database. One click downloads a backup, then for each project:
// upload the same bytes as a file → check the file is publicly readable →
// point the project at it. A cover is never replaced before its file checks
// out, so it is safe to stop or retry at any time.
import { useState } from 'react';
import { Loader2, HardDriveDownload } from 'lucide-react';
import { publicAnonKey } from '/utils/supabase/info';
import { API_BASE, type Project } from './adminShared';
import { dataUrlToFile, isEmbeddedImage, uploadImageFile } from '../../utils/uploadImage';

async function moveCover(p: Project): Promise<void> {
  const file = dataUrlToFile(p.imageUrl);
  const url = await uploadImageFile(file);

  const check = await fetch(url, { cache: 'no-store' });
  if (!check.ok || (await check.blob()).size !== file.size) throw new Error('the uploaded file did not match the original');

  // Only the cover is sent, so no other field can change.
  const res = await fetch(`${API_BASE}/projects/${p.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${publicAnonKey}`,
      'X-Admin-Token': localStorage.getItem('admin_token') ?? '',
    },
    body: JSON.stringify({ imageUrl: url }),
  });
  const data = await res.json().catch(() => null);
  if (!data?.success || data.data?.imageUrl !== url) throw new Error(data?.error || `saving failed (${res.status})`);
}

export function MoveCoversNotice({ projects, beforeStart, onDone }: {
  projects: Project[];
  /** Runs `start` once it's safe (e.g. no unsaved form open). */
  beforeStart: (start: () => void) => void;
  onDone: () => void | Promise<void>;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [moved, setMoved] = useState<number | null>(null);
  const count = projects.filter(p => isEmbeddedImage(p.imageUrl)).length;
  if (!count) return null;

  const run = async () => {
    setErrors([]);
    setMoved(null);
    setProgress({ done: 0, total: count });
    const failed: string[] = [];
    let ok = 0;
    try {
      // Fresh copy: the list on screen may be out of date.
      const res = await fetch(`${API_BASE}/projects`, { headers: { Authorization: `Bearer ${publicAnonKey}` }, cache: 'no-store' });
      const fresh: Project[] = (await res.json())?.data ?? [];
      if (!fresh.length) throw new Error('Could not load the projects, so nothing was changed.');

      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ data: fresh }, null, 1)], { type: 'application/json' }));
      a.download = `fastoosh-projects-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);

      const todo = fresh.filter(p => isEmbeddedImage(p.imageUrl));
      setProgress({ done: 0, total: todo.length });
      for (const [i, p] of todo.entries()) {
        try { await moveCover(p); ok++; }
        catch (err: any) { failed.push(`${p.title.trim()}: ${err?.message || 'failed'}`); }
        setProgress({ done: i + 1, total: todo.length });
      }
    } catch (err: any) {
      failed.push(err?.message || 'Something went wrong.');
    }
    setErrors(failed);
    setMoved(ok);
    setProgress(null);
  };

  const finished = moved !== null && !errors.length;
  return (
    <div className="mx-3 mt-3 p-3 rounded-lg border border-amber-500/25 bg-amber-500/8 text-xs text-amber-100/90 space-y-2">
      {progress ? (
        <p className="flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />Moving covers: {progress.done} of {progress.total}. Keep this page open.</p>
      ) : finished ? (
        <>
          <p>{moved} cover{moved === 1 ? '' : 's'} moved. The project list will load much faster now.</p>
          <button type="button" onClick={() => onDone()} className="px-3 py-1.5 rounded-md text-xs font-medium bg-white/10 hover:bg-white/20 text-white">Done</button>
        </>
      ) : (
        <>
          {errors.length > 0 ? (
            <div role="alert">
              <p>{moved ? `${moved} moved. ` : ''}These kept their old cover:</p>
              <ul className="list-disc pl-4 mt-1">{errors.map(e => <li key={e}>{e}</li>)}</ul>
            </div>
          ) : (
            <p>{count} cover image{count === 1 ? ' is' : 's are'} stored inside the database, which slows down the site. Moving them to image files keeps the same quality.</p>
          )}
          <button type="button" onClick={() => beforeStart(run)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 text-amber-50">
            <HardDriveDownload className="w-3.5 h-3.5" />{errors.length ? 'Try again' : 'Back up and move'}
          </button>
        </>
      )}
    </div>
  );
}
