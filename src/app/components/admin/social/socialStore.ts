// Social video, server side: the setup of each project is kept on the server
// (private, admin only), with the list of videos uploaded to Bunny from it.
import * as tus from 'tus-js-client';
import { API_BASE, adminHeaders, type Project } from '../adminShared';

export interface Upload {
  guid: string; format: string; title: string; embedUrl: string; at: string;
}

/** What the server keeps per project. `setup` is the tab's own saved state. */
export interface SocialRecord<T = unknown> { setup?: T; uploads?: Upload[]; savedAt?: string }

export async function loadRecord<T>(projectId: string): Promise<SocialRecord<T> | null> {
  const res = await fetch(`${API_BASE}/admin/social/${encodeURIComponent(projectId)}`, { headers: adminHeaders(), cache: 'no-store' });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || `Server answered ${res.status}`);
  return json.data ?? null;
}

export async function saveRecord<T>(projectId: string, record: SocialRecord<T>) {
  const res = await fetch(`${API_BASE}/admin/social/${encodeURIComponent(projectId)}`, {
    method: 'PUT', headers: { ...adminHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(record),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || `Server answered ${res.status}`);
}

export type Network = 'linkedin' | 'instagram';

export async function draftCaption(p: Project, opts: { language: string; network: Network; url: string; instruction: string }) {
  const project = {
    title: p.title, client: p.client, category: p.category, year: p.year, description: p.description,
    goal: p.goal, approach: p.approach, outcome: p.outcome, deliverables: p.deliverables, tags: p.tags,
  };
  const res = await fetch(`${API_BASE}/admin/social-caption`, {
    method: 'POST', headers: { ...adminHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ project, ...opts }),
  });
  const json = await res.json().catch(() => null);
  if (res.status === 404) throw new Error('The server does not have this yet: paste the new server code in Supabase.');
  if (!json?.success) throw new Error(json?.error || `Server answered ${res.status}`);
  return json.data.text as string;
}

/** Uploads a video to Bunny Stream and waits until it can be played. */
export async function uploadToBunny(blob: Blob, title: string, onStep: (step: 'upload' | 'encode', pct: number) => void, signal?: AbortSignal) {
  const res = await fetch(`${API_BASE}/admin/bunny/create-video`, {
    method: 'POST', headers: { ...adminHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ title }),
  });
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || 'Bunny did not create the video.');

  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(new File([blob], `${title}.mp4`, { type: 'video/mp4' }), {
      endpoint: data.tus.endpoint,
      retryDelays: [0, 3000, 5000, 10000],
      chunkSize: 50 * 1024 * 1024,
      headers: {
        AuthorizationSignature: data.tus.authorizationSignature,
        AuthorizationExpire: String(data.tus.authorizationExpire),
        VideoId: data.videoGuid,
        LibraryId: String(data.libraryId),
      },
      metadata: { filetype: 'video/mp4', title },
      onError: e => reject(e),
      onProgress: (sent, total) => onStep('upload', total ? sent / total : 0),
      onSuccess: () => resolve(),
    });
    signal?.addEventListener('abort', () => { upload.abort(true).catch(() => {}); reject(new DOMException('Stopped', 'AbortError')); });
    upload.start();
  });

  // Bunny: 3 finished, 4 playable, 5 failed.
  for (let i = 0; i < 240; i++) {
    if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
    const r = await fetch(`${API_BASE}/admin/bunny/video/${data.videoGuid}`, { headers: adminHeaders() }).then(x => x.json()).catch(() => null);
    if (r?.success) {
      if (r.status === 5) throw new Error('Bunny could not encode the video.');
      if (r.status >= 3) break;
      onStep('encode', (r.encodeProgress ?? 0) / 100);
    }
    await new Promise(ok => setTimeout(ok, 4000));
  }
  return { guid: data.videoGuid as string, embedUrl: data.embedUrl as string };
}
