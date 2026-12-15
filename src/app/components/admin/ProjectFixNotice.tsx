// A one-click repair offered in Admin → Projects while some projects need it.
// Downloads a backup of every project first, then fixes them one at a time.
// A project that fails is left as it was and can be retried.
import { useState } from 'react';
import { Loader2, HardDriveDownload } from 'lucide-react';
import { adminHeaders, API_BASE, fetchAdminProjects, type Project } from './adminShared';
import { dataUrlToFile, isEmbeddedImage, uploadImageFile } from '../../utils/uploadImage';
import { cleanGallery, galleryNeedsCleaning } from '../../utils/projectGallery';

/** Sends only the given fields, so nothing else on the project can change. */
async function updateProject(id: string, patch: Partial<Project>): Promise<Project> {
  const res = await fetch(`${API_BASE}/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify(patch),
  });
  if (res.status === 401) throw new Error('your session expired, log in again');
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || `saving failed (${res.status})`);
  return data.data;
}

interface Fix {
  needs: (p: Project) => boolean;
  apply: (p: Project) => Promise<void>;
  intro: (count: number) => string;
  working: string;
  finished: (count: number) => string;
  button: string;
}

const FIXES: Record<'covers' | 'gallery', Fix> = {
  // Covers stored as base64 text in the database → image files.
  covers: {
    needs: p => isEmbeddedImage(p.imageUrl),
    apply: async p => {
      const file = dataUrlToFile(p.imageUrl);
      const url = await uploadImageFile(file);
      // Never switch the cover before the uploaded file checks out.
      const check = await fetch(url, { cache: 'no-store' });
      if (!check.ok || (await check.blob()).size !== file.size) throw new Error('the uploaded file did not match the original');
      if ((await updateProject(p.id, { imageUrl: url })).imageUrl !== url) throw new Error('the new cover was not saved');
    },
    intro: n => `${n} cover image${n === 1 ? ' is' : 's are'} stored inside the database, which slows down the site. Moving them to image files keeps the same quality.`,
    working: 'Moving covers',
    finished: n => `${n} cover${n === 1 ? '' : 's'} moved. The project list will load much faster now.`,
    button: 'Back up and move',
  },
  gallery: {
    needs: p => galleryNeedsCleaning(p.screenshots, p.videoUrl),
    apply: async p => {
      const screenshots = cleanGallery(p.screenshots, p.videoUrl);
      const saved = await updateProject(p.id, { screenshots });
      if (JSON.stringify(saved.screenshots ?? []) !== JSON.stringify(screenshots)) throw new Error('the gallery was not saved');
    },
    intro: n => `${n} project${n === 1 ? ' has' : 's have'} leftovers in the gallery: empty entries, the main video repeated, or the same link twice. Everything else stays as it is.`,
    working: 'Cleaning galleries',
    finished: n => `${n} galler${n === 1 ? 'y' : 'ies'} cleaned.`,
    button: 'Back up and clean',
  },
};

function downloadBackup(projects: Project[]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ data: projects }, null, 1)], { type: 'application/json' }));
  a.download = `fastoosh-projects-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

export function ProjectFixNotice({ fix, projects, beforeStart, onDone }: {
  fix: keyof typeof FIXES;
  projects: Project[];
  /** Runs `start` once it's safe (e.g. no unsaved form open). */
  beforeStart: (start: () => void) => void;
  onDone: () => void | Promise<void>;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [fixed, setFixed] = useState<number | null>(null);
  const f = FIXES[fix];
  const count = projects.filter(f.needs).length;
  if (!count) return null;

  const run = async () => {
    setErrors([]);
    setFixed(null);
    setProgress({ done: 0, total: count });
    const failed: string[] = [];
    let ok = 0;
    try {
      // Fresh copy: the list on screen may be out of date.
      const { projects: fresh } = await fetchAdminProjects();
      if (!fresh.length) throw new Error('Could not load the projects, so nothing was changed.');
      downloadBackup(fresh);
      const todo = fresh.filter(f.needs);
      setProgress({ done: 0, total: todo.length });
      for (const [i, p] of todo.entries()) {
        try { await f.apply(p); ok++; }
        catch (err: any) { failed.push(`${p.title.trim()}: ${err?.message || 'failed'}`); }
        setProgress({ done: i + 1, total: todo.length });
      }
    } catch (err: any) {
      failed.push(err?.message || 'Something went wrong.');
    }
    setErrors(failed);
    setFixed(ok);
    setProgress(null);
  };

  return (
    <div className="mx-3 mt-3 p-3 rounded-lg border border-amber-500/25 bg-amber-500/8 text-xs text-amber-100/90 space-y-2">
      {progress ? (
        <p className="flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />{f.working}: {progress.done} of {progress.total}. Keep this page open.</p>
      ) : fixed !== null && !errors.length ? (
        <>
          <p>{f.finished(fixed)}</p>
          <button type="button" onClick={() => onDone()} className="px-3 py-1.5 rounded-md text-xs font-medium bg-white/10 hover:bg-white/20 text-white">Done</button>
        </>
      ) : (
        <>
          {errors.length > 0 ? (
            <div role="alert">
              <p>{fixed ? `${fixed} done. ` : ''}These were left as they were:</p>
              <ul className="list-disc pl-4 mt-1">{errors.map(e => <li key={e}>{e}</li>)}</ul>
            </div>
          ) : <p>{f.intro(count)}</p>}
          <button type="button" onClick={() => beforeStart(run)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 text-amber-50">
            <HardDriveDownload className="w-3.5 h-3.5" />{errors.length ? 'Try again' : f.button}
          </button>
        </>
      )}
    </div>
  );
}
