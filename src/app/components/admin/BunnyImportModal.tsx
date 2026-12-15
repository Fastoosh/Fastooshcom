// "Import from Bunny": scans every collection in the Bunny library, shows which
// ones aren't on the site yet, and prepares a project draft for each one (main
// video, cover, gallery, client, category, year). Nothing is published until
// the admin presses Publish.
//
// Projects are saved directly from here rather than through Admin's
// saveProject, because that reloads the whole admin screen after every save
// and would close this window. The parent refreshes once, on close.
import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Loader2, Folder, Sparkles, Play, Check, AlertTriangle, ExternalLink, RefreshCw, Image as ImageIcon } from 'lucide-react';
import { publicAnonKey } from '/utils/supabase/info';
import { API_BASE, createSlug, type Project } from './adminShared';
import { AdminSelect } from './AdminSelect';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { fetchImageBlob, uploadCover } from '../../utils/uploadImage';
import { retryBunnyThumbnail } from '../../utils/bunnyStream';
import {
  analyzeCollection, aiInstructionFor, changeMain, markTwins, missingFields, normalizeName, uniqueSlug,
  type AnalyzedCollection, type BunnyCollection, type BunnyVideo, type ProjectDraft,
} from '../../utils/bunnyImport';

interface BunnyImportModalProps {
  projects: Project[];
  categories: string[];
  /** Drafts can be saved hidden (needs the server and database update). */
  supportsHidden: boolean;
  /** createdAny = projects were published, so the parent should refresh its list. */
  onClose: (createdAny: boolean) => void;
  /** Continue editing this draft in the normal project form. */
  onOpenInForm: (project: Project, createdAny: boolean) => void;
  onOpenExisting: (id: string, createdAny: boolean) => void;
}

type Filter = 'new' | 'check' | 'used' | 'all';
interface RowState { busy?: 'ai' | 'publish'; error?: string; published?: string /* slug */; hidden?: boolean }

const authHeaders = () => ({
  Authorization: `Bearer ${publicAnonKey}`,
  'X-Admin-Token': localStorage.getItem('admin_token') ?? '',
});

async function callApi(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers: { ...authHeaders(), ...(init.headers || {}) } });
  if (res.status === 401) throw new Error('Your session expired. Log in again, then retry.');
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || `The server answered with an error (${res.status}).`);
  return data;
}

async function fetchAllPages<T>(path: string, params: Record<string, string>, key: string): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  let pages = 1;
  do {
    const qs = new URLSearchParams({ ...params, page: String(page), itemsPerPage: '100' });
    const data = await callApi(`${path}?${qs}`);
    all.push(...(data[key] ?? []));
    pages = data.totalPages ?? 1;
    page++;
  } while (page <= pages && page <= 50);
  return all;
}

/** Copy a Bunny thumbnail into site storage, so covers are small, public files. */
async function storeCover(video: BunnyVideo): Promise<string> {
  const image = await fetchImageBlob(video.thumbnail).catch(() => { throw new Error('Could not load the cover image from Bunny.'); });
  return uploadCover(new File([image], 'cover.jpg', { type: 'image/jpeg' }));
}

const fmtLength = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const toLines = (s: string) => s.split('\n');
const clean = (list: string[]) => list.map(s => s.trim()).filter(Boolean);

export function BunnyImportModal({ projects, categories, supportsHidden, onClose, onOpenInForm, onOpenExisting }: BunnyImportModalProps) {
  const [rows, setRows] = useState<AnalyzedCollection[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [scanning, setScanning] = useState(true);
  const [scanError, setScanError] = useState('');
  const [failed, setFailed] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('new');
  const [activeId, setActiveId] = useState('');
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [state, setState] = useState<Record<string, RowState>>({});
  const [bulk, setBulk] = useState<'ai' | 'publish' | 'hide' | null>(null);
  const [preview, setPreview] = useState('');
  const [edited, setEdited] = useState(false);
  const alive = useRef(true);
  const takenSlugs = useRef(new Set(projects.map(p => p.slug || createSlug(p.title))));

  const createdAny = Object.values(state).some(s => s.published);
  const working = !!bulk || Object.values(state).some(s => s.busy);

  const isDuplicate = (r: AnalyzedCollection) => r.usedBy.length === 0 && r.videos.length > 0 && (r.similar.length > 0 || r.twins.length > 0);
  // Includes collections with nothing playable yet, so a fresh upload is never missing from the list.
  const isNew = (r: AnalyzedCollection) => r.usedBy.length === 0 && !isDuplicate(r);

  // ── Scan ──
  const scan = async () => {
    setScanning(true);
    setScanError('');
    setFailed([]);
    setProgress(null);
    try {
      const collections = await fetchAllPages<BunnyCollection>('/admin/bunny/collections', {}, 'collections');
      const loaded: (BunnyVideo[] | null)[] = collections.map(() => null);
      const errors: string[] = [];
      let next = 0;
      let done = 0;
      setProgress({ done, total: collections.length });
      const worker = async () => {
        while (next < collections.length && alive.current) {
          const i = next++;
          const col = collections[i];
          try {
            // Always ask: Bunny's own video count can lag behind new uploads.
            loaded[i] = await fetchAllPages<BunnyVideo>('/admin/bunny/videos', { orderBy: 'title', collection: col.guid }, 'videos');
          } catch (err) {
            console.error('[BunnyImport] collection failed:', col.name, err);
            errors.push(col.name);
          }
          done++;
          if (alive.current) setProgress({ done, total: collections.length });
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (!alive.current) return;
      // Whole library, including videos outside any collection, so re-uploaded
      // copies of a project's videos are recognised. Optional: names still work without it.
      const extra = await fetchAllPages<BunnyVideo>('/admin/bunny/videos', { orderBy: 'title' }, 'videos').catch(err => {
        console.warn('[BunnyImport] library list failed:', err);
        return [] as BunnyVideo[];
      });
      if (!alive.current) return;
      const library = new Map([...loaded.flatMap(v => v ?? []), ...extra].map(v => [v.guid.toLowerCase(), v]));
      const ok = markTwins(collections.flatMap((col, i) => {
        const videos = loaded[i];
        return videos ? [analyzeCollection(col, videos, projects, categories, undefined, library)] : [];
      }));
      setRows(ok);
      setFailed(errors);
      // Phones show one pane at a time, so start them on the list.
      const wide = window.matchMedia('(min-width: 768px)').matches;
      setActiveId((wide && ok.find(r => isNew(r) && r.videos.length > 0)?.collection.guid) || '');
    } catch (err: any) {
      console.error('[BunnyImport] scan failed:', err);
      if (alive.current) setScanError(err?.message || 'Could not read your Bunny library.');
    } finally {
      if (alive.current) setScanning(false);
    }
  };

  useEffect(() => {
    alive.current = true;
    scan();
    return () => { alive.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Row helpers ──
  const counts = { new: rows.filter(isNew).length, check: rows.filter(isDuplicate).length, used: rows.filter(r => r.usedBy.length > 0).length, all: rows.length };
  // Searching looks through every tab; each row says where the collection stands.
  const query = normalizeName(search);
  const visible = rows.filter(r => query
    ? normalizeName(`${r.collection.name} ${r.draft.title}`).includes(query)
    : filter === 'all' || (filter === 'new' ? isNew(r) : filter === 'check' ? isDuplicate(r) : r.usedBy.length > 0));
  const active = rows.find(r => r.collection.guid === activeId) ?? null;

  const patchState = (id: string, patch: Partial<RowState>) =>
    setState(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  const updateDraft = (id: string, fn: (d: ProjectDraft) => ProjectDraft) =>
    setRows(prev => prev.map(r => (r.collection.guid === id ? { ...r, draft: fn(r.draft) } : r)));
  const edit = (patch: Partial<ProjectDraft>) => {
    if (!active) return;
    setEdited(true);
    updateDraft(active.collection.guid, d => ({ ...d, ...patch }));
  };

  const selected = rows.filter(r => checked.has(r.collection.guid) && !state[r.collection.guid]?.published);
  const readyToPublish = selected.filter(r => !missingFields(r.draft).length);
  const needText = selected.filter(r => r.draft.title.trim() && !r.draft.description.trim());

  // ── AI text ──
  const writeText = async (row: AnalyzedCollection): Promise<boolean> => {
    const id = row.collection.guid;
    const d = row.draft;
    patchState(id, { busy: 'ai', error: undefined });
    try {
      const { data = {} } = await callApi('/admin/generate-project-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: {
            title: d.title, category: d.category, client: d.client, description: d.description,
            goal: d.goal, approach: d.approach, outcome: d.outcome,
            tags: clean(d.tags), deliverables: clean(d.deliverables),
          },
          instruction: aiInstructionFor(row.videos, d),
          improveExisting: false,
        }),
      });
      const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
      // Only fills what is still empty, so anything typed meanwhile is kept.
      updateDraft(id, cur => ({
        ...cur,
        description: cur.description.trim() ? cur.description : String(data.description ?? '').slice(0, 250),
        goal: cur.goal.trim() ? cur.goal : String(data.goal ?? ''),
        approach: cur.approach.trim() ? cur.approach : String(data.approach ?? ''),
        outcome: cur.outcome.trim() ? cur.outcome : String(data.outcome ?? ''),
        tags: clean(cur.tags).length ? cur.tags : list(data.tags),
        deliverables: clean(cur.deliverables).length ? cur.deliverables : list(data.deliverables),
      }));
      setEdited(true);
      patchState(id, { busy: undefined });
      return true;
    } catch (err: any) {
      patchState(id, { busy: undefined, error: `AI text: ${err?.message || 'failed'}` });
      return false;
    }
  };

  // ── Publish ──
  const toProject = async (row: AnalyzedCollection): Promise<Project> => {
    const d = row.draft;
    const byGuid = new Map(row.videos.map(v => [v.guid, v]));
    const main = byGuid.get(d.mainGuid)!;
    const cover = byGuid.get(d.coverGuid) ?? main;
    return {
      id: `project-${Date.now()}`,
      slug: uniqueSlug(createSlug(d.title), takenSlugs.current),
      title: d.title.trim(),
      description: d.description.trim(),
      category: d.category,
      year: d.year,
      imageUrl: await storeCover(cover),
      videoUrl: main.embedUrl,
      tags: clean(d.tags),
      featured: false,
      client: d.client.trim(),
      goal: d.goal.trim(),
      approach: d.approach.trim(),
      outcome: d.outcome.trim(),
      deliverables: clean(d.deliverables),
      screenshots: d.gallery.map(g => byGuid.get(g)?.embedUrl).filter((u): u is string => !!u),
    };
  };

  const publish = async (row: AnalyzedCollection, hidden = false): Promise<boolean> => {
    const id = row.collection.guid;
    patchState(id, { busy: 'publish', error: undefined });
    try {
      const project = await toProject(row);
      await callApi('/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hidden ? { ...project, hidden: true } : project),
      });
      takenSlugs.current.add(project.slug!);
      patchState(id, { busy: undefined, published: project.slug, hidden });
      setChecked(prev => { const n = new Set(prev); n.delete(id); return n; });
      return true;
    } catch (err: any) {
      patchState(id, { busy: undefined, error: `Not ${hidden ? 'saved' : 'published'}: ${err?.message || 'failed'}` });
      return false;
    }
  };

  const confirmPublish = (list: AnalyzedCollection[]) => window.confirm(
    `Publish ${list.length === 1 ? `“${list[0].draft.title}”` : `${list.length} projects`}? Visitors will see ${list.length === 1 ? 'it' : 'them'} on the site right away.`,
  );

  // One at a time: the server numbers projects in order, and the AI has rate limits.
  const runBulk = async (kind: 'ai' | 'publish' | 'hide') => {
    const list = kind === 'ai' ? needText : readyToPublish;
    if (!list.length || (kind === 'publish' && !confirmPublish(list))) return;
    setBulk(kind);
    for (const row of list) {
      if (!alive.current) return;
      await (kind === 'ai' ? writeText(row) : publish(row, kind === 'hide'));
    }
    setBulk(null);
  };

  const openInForm = async (row: AnalyzedCollection) => {
    const id = row.collection.guid;
    patchState(id, { busy: 'publish', error: undefined });
    try {
      const project = await toProject(row);
      if (!confirmDiscard(id)) { patchState(id, { busy: undefined }); return; }
      onOpenInForm(project, createdAny);
    } catch (err: any) {
      patchState(id, { busy: undefined, error: err?.message || 'Could not prepare the project.' });
    }
  };

  // Drafts live only in this window. `exceptId` is the one being carried over.
  const confirmDiscard = (exceptId = '') => {
    if (!edited) return true;
    const pending = rows.some(r => {
      const id = r.collection.guid;
      return id !== exceptId && !state[id]?.published && r.draft.description.trim();
    });
    return !pending || window.confirm('Leave the importer? Drafts you haven’t published will be lost.');
  };

  // A rescan rebuilds every draft, so it asks first when there is unsaved work.
  const rescan = () => {
    if (working || (edited && !window.confirm('Rescan Bunny? Changes to drafts you haven’t published will be lost.'))) return;
    setEdited(false);
    setChecked(new Set());
    setState(prev => Object.fromEntries(Object.entries(prev).filter(([, v]) => v.published)));
    scan();
  };

  const close = () => { if (!working && confirmDiscard()) onClose(createdAny); };
  const openExisting = (id: string) => { if (!working && confirmDiscard()) onOpenExisting(id, createdAny); };

  const clientOptions = useMemo(
    () => [...new Set(projects.map(p => (p.client || '').trim()).filter(Boolean))].sort(),
    [projects],
  );

  const inputCls = 'bg-black/40 border-white/15 text-white';
  const labelCls = 'block text-xs font-medium text-white/60 mb-1';

  const renderEditor = (row: AnalyzedCollection) => {
    const id = row.collection.guid;
    const d = row.draft;
    const st = state[id] ?? {};
    const missing = missingFields(d);
    const locked = !!st.busy || !!bulk;

    if (st.published) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center p-8 gap-3">
          <div className="w-12 h-12 rounded-full bg-emerald-500/15 flex items-center justify-center"><Check className="w-6 h-6 text-emerald-400" /></div>
          <p className="text-white font-semibold">{d.title} is {st.hidden ? 'saved as hidden' : 'live'}</p>
          <a href={`/projects/${st.published}${st.hidden ? '?preview=1' : ''}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-violet-300 hover:text-white">
            {st.hidden ? 'Preview the page' : 'View the page'} <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <p className="text-xs text-white/40 max-w-xs">{st.hidden ? 'Visitors can’t see it. When it’s ready, open it in Projects and untick “Hidden from the site”.' : 'When you’ve finished adding projects, press Republish so Google and link previews pick them up.'}</p>
        </div>
      );
    }

    return (
      <div className="p-4 sm:p-5 space-y-5">
        <button type="button" onClick={() => setActiveId('')} className="md:hidden -ml-1 px-2 py-1 text-sm text-white/70 hover:text-white">← All collections</button>

        {row.usedBy.length > 0 && (
          <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3 text-sm text-sky-100">
            Already used by{' '}
            {row.usedBy.map((p, i) => (
              <span key={p.id}>{i > 0 && ', '}<button type="button" onClick={() => openExisting(p.id)} className="text-sm underline underline-offset-2 hover:text-white">{p.title}</button></span>
            ))}.{' '}
            {row.unusedCount > 0
              ? `${row.unusedCount} of its ${row.videos.length} videos ${row.unusedCount === 1 ? 'isn’t' : 'aren’t'} on the site.`
              : 'All of its videos are on the site.'}
          </div>
        )}
        {row.similar.length > 0 && (
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-100">
            <p>You may already have this project. Compare before publishing:</p>
            <ul className="mt-1 space-y-0.5">
              {row.similar.map(p => (
                <li key={p.id}><button type="button" onClick={() => openExisting(p.id)} className="text-sm underline underline-offset-2 hover:text-white">{p.title}</button> ({p.why})</li>
              ))}
            </ul>
          </div>
        )}
        {row.twins.length > 0 && (
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-100">
            Looks like the same content as {row.twins.length === 1 ? 'another Bunny collection' : 'other Bunny collections'}: {row.twins.join(', ')}. Publish only one of them.
          </div>
        )}
        {row.sameClient.length > 0 && (
          <p className="text-xs text-white/50">Already on the site for this client: {row.sameClient.map(p => p.title).join(', ')}</p>
        )}
        {row.unplayable > 0 && (
          <p className="text-xs text-amber-300/80">{row.unplayable} video{row.unplayable === 1 ? ' is' : 's are'} still encoding or failed on Bunny, so {row.unplayable === 1 ? 'it isn’t' : 'they aren’t'} shown.</p>
        )}

        {row.videos.length === 0 ? (
          <p className="text-sm text-white/50">
            {row.unplayable ? 'Nothing to import yet. Once Bunny finishes encoding, press Rescan.' : 'This collection has no videos in it on Bunny. Move its videos into the collection, then press Rescan.'}
          </p>
        ) : (
          <fieldset disabled={locked} className="space-y-5 disabled:opacity-60">
            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
                <h4 className="text-sm font-semibold text-white">Videos</h4>
                <p className="text-xs text-white/45">{d.gallery.length} in the gallery · {row.videos.length} in the collection</p>
              </div>
              <p className={`text-xs mb-3 ${row.mainUnsure ? 'text-amber-300/90' : 'text-white/45'}`}>
                Suggested main video: {row.mainReason}.{row.mainUnsure && ' It was a close call, so please check it.'}
              </p>
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {[...row.videos].sort((a, b) => Number(b.guid === d.mainGuid) - Number(a.guid === d.mainGuid)).map(v => {
                  const isMain = v.guid === d.mainGuid;
                  const inGallery = d.gallery.includes(v.guid);
                  const isCover = v.guid === d.coverGuid;
                  return (
                    <div key={v.guid} className={`rounded-lg overflow-hidden border ${isMain ? 'border-violet-400 ring-1 ring-violet-400' : inGallery ? 'border-white/20' : 'border-white/8'}`}>
                      <button type="button" onClick={() => setPreview(v.embedUrl)} title="Play" className="relative block w-full aspect-video bg-black group">
                        <img src={v.thumbnail} alt="" loading="lazy" onError={e => retryBunnyThumbnail(e.currentTarget)} className={`w-full h-full object-contain ${isMain || inGallery ? '' : 'opacity-35'}`} />
                        <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 bg-black/40 transition-opacity"><Play className="w-6 h-6 text-white" /></span>
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] text-white tabular-nums">{fmtLength(v.length)}</span>
                        {isMain && <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-violet-600 text-[10px] font-semibold text-white">Main video</span>}
                        {isCover && <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] text-white">Cover</span>}
                      </button>
                      <div className="p-2 space-y-1.5">
                        <p className="text-xs text-white/80 truncate" title={v.title}>{v.title}</p>
                        {row.leftOut[v.guid] && !inGallery && !isMain && <p className="text-[11px] text-amber-300/80">{row.leftOut[v.guid]}, left out</p>}
                        <div className="flex flex-wrap gap-1">
                          {!isMain && (
                            <>
                              <button type="button" aria-pressed={inGallery}
                                onClick={() => edit({ gallery: inGallery ? d.gallery.filter(g => g !== v.guid) : [...d.gallery, v.guid] })}
                                className={`px-2 py-1 rounded text-[11px] ${inGallery ? 'bg-white/15 text-white' : 'bg-white/5 text-white/50 hover:text-white'}`}>
                                {inGallery ? '✓ Gallery' : '+ Gallery'}
                              </button>
                              <button type="button" onClick={() => { setEdited(true); updateDraft(id, cur => changeMain(cur, v.guid)); }}
                                className="px-2 py-1 rounded text-[11px] bg-white/5 text-white/60 hover:text-white">Make main</button>
                            </>
                          )}
                          {!isCover && (
                            <button type="button" onClick={() => edit({ coverGuid: v.guid })}
                              className="px-2 py-1 rounded text-[11px] bg-white/5 text-white/60 hover:text-white inline-flex items-center gap-1"><ImageIcon className="w-3 h-3" />Cover</button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} htmlFor="bi-title">Title</label>
                <Input id="bi-title" value={d.title} onChange={e => edit({ title: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="bi-client">Client</label>
                <Input id="bi-client" list="bi-clients" value={d.client} onChange={e => edit({ client: e.target.value })} placeholder="Optional" className={inputCls} />
                <datalist id="bi-clients">{clientOptions.map(c => <option key={c} value={c} />)}</datalist>
                {row.guesses.client && <p className="text-[11px] text-white/40 mt-1">{row.guesses.client}</p>}
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <AdminSelect value={d.category} onChange={v => edit({ category: v })} options={categories.map(c => ({ value: c, label: c }))} placeholder="Select category" disabled={locked} />
                {row.guesses.category && <p className="text-[11px] text-white/40 mt-1">{row.guesses.category}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="bi-year">Year</label>
                <Input id="bi-year" type="number" value={d.year || ''} onChange={e => edit({ year: parseInt(e.target.value) || 0 })} className={inputCls} />
                {row.guesses.year && <p className="text-[11px] text-white/40 mt-1">{row.guesses.year}</p>}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">Text</h4>
                <button type="button" onClick={() => writeText(row)} disabled={locked || !d.title.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-40">
                  {st.busy === 'ai' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {st.busy === 'ai' ? 'Writing…' : 'Fill empty fields with AI'}
                </button>
              </div>
              <p className="text-xs text-white/45">The AI only sees the names, lengths and formats of the videos, not the footage. Read what it writes before publishing.</p>
              <div>
                <label className={labelCls} htmlFor="bi-desc">Short description (required)</label>
                <Textarea id="bi-desc" rows={2} value={d.description} onChange={e => edit({ description: e.target.value })} className={inputCls} />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {([['goal', 'Goal'], ['approach', 'Approach'], ['outcome', 'Outcome']] as const).map(([key, label]) => (
                  <div key={key}>
                    <label className={labelCls} htmlFor={`bi-${key}`}>{label}</label>
                    <Textarea id={`bi-${key}`} rows={3} value={d[key]} onChange={e => edit({ [key]: e.target.value })} className={inputCls} />
                  </div>
                ))}
                <div>
                  <label className={labelCls} htmlFor="bi-deliv">Deliverables, one per line</label>
                  <Textarea id="bi-deliv" rows={3} value={d.deliverables.join('\n')} onChange={e => edit({ deliverables: toLines(e.target.value) })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="bi-tags">Tags, separated by commas</label>
                <Input id="bi-tags" value={d.tags.join(',')} onChange={e => edit({ tags: e.target.value.split(',') })} className={inputCls} />
              </div>
            </section>
          </fieldset>
        )}

        {st.error && <p role="alert" className="text-sm text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg p-3">{st.error}</p>}

        {row.videos.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-white/10">
            <button type="button" disabled={locked || missing.length > 0} onClick={() => confirmPublish([row]) && publish(row)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40 disabled:cursor-not-allowed">
              {st.busy === 'publish' && <Loader2 className="w-4 h-4 animate-spin" />}
              Publish project
            </button>
            {supportsHidden && (
              <button type="button" disabled={locked || missing.length > 0} onClick={() => publish(row, true)}
                className="px-4 py-2 rounded-lg text-sm bg-white/8 hover:bg-white/15 text-white disabled:opacity-40">
                Save as hidden
              </button>
            )}
            <button type="button" disabled={locked || !d.mainGuid} onClick={() => openInForm(row)}
              className="px-4 py-2 rounded-lg text-sm bg-white/8 hover:bg-white/15 text-white disabled:opacity-40">
              Continue in the full form
            </button>
            {missing.length > 0 && <p className="text-xs text-white/50">Still needed: {missing.join(', ')}</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[9990] flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Import projects from Bunny">
      <div className="bg-[#0a0a0f] sm:border border-white/10 sm:rounded-2xl w-full max-w-7xl h-full sm:h-[calc(100vh-2rem)] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <h2 className="text-white font-semibold text-lg leading-tight">Import projects from Bunny</h2>
            <p className="text-white/45 text-xs mt-0.5">Each collection becomes a project draft. Nothing goes live until you publish it.</p>
          </div>
          <button type="button" onClick={close} disabled={working} aria-label="Close" title={working ? 'Wait for the current step to finish' : 'Close'} className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30"><X className="w-5 h-5" /></button>
        </div>

        {scanning ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white/60 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
            {progress ? `Checking collections: ${progress.done} of ${progress.total}` : 'Reading your Bunny library…'}
          </div>
        ) : scanError ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <AlertTriangle className="w-6 h-6 text-amber-400" />
            <p className="text-sm text-white/80 max-w-md">{scanError}</p>
            <button type="button" onClick={scan} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm text-white"><RefreshCw className="w-4 h-4" />Try again</button>
          </div>
        ) : (
          <div className="flex-1 flex min-h-0">
            {/* Collections */}
            <div className={`${active ? 'hidden md:flex' : 'flex'} w-full md:w-80 shrink-0 flex-col md:border-r border-white/10 min-h-0`}>
              <div className="flex gap-2 px-3 pt-3">
                <Input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search all collections" aria-label="Search all collections" className={`${inputCls} h-8 text-xs flex-1 min-w-0`} />
                <button type="button" onClick={rescan} disabled={working} className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs bg-white/8 hover:bg-white/15 text-white disabled:opacity-40"><RefreshCw className="w-3.5 h-3.5" />Rescan</button>
              </div>
              <div className="flex gap-1 p-3 border-b border-white/8">
                {([['new', 'New'], ['check', 'Duplicates?'], ['used', 'Added'], ['all', 'All']] as const).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={!query && filter === key} onClick={() => { setSearch(''); setFilter(key); }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap ${!query && filter === key ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white'}`}>
                    {label} <span className="tabular-nums opacity-60">{counts[key]}</span>
                  </button>
                ))}
              </div>
              {failed.length > 0 && (
                <p className="px-4 py-2 text-xs text-amber-300/90 border-b border-white/8">
                  Couldn’t read {failed.join(', ')}. Press Rescan to try again.
                </p>
              )}
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {visible.length === 0 && (
                  <p className="text-sm text-white/40 text-center px-4 py-10">
                    {query ? `No collection matches “${search.trim()}”. If you just created it, press Rescan.` : rows.length === 0 ? 'No collections found in your Bunny library.' : filter === 'new' ? 'No new collections.' : 'Nothing here.'}
                  </p>
                )}
                {visible.map(r => {
                  const id = r.collection.guid;
                  const st = state[id] ?? {};
                  const thumb = r.videos.find(v => v.guid === r.draft.coverGuid)?.thumbnail;
                  const note = st.published ? (st.hidden ? 'Saved as hidden' : 'Published')
                    : st.busy === 'ai' ? 'Writing text…'
                    : st.busy === 'publish' ? 'Publishing…'
                    : st.error ? 'Needs attention'
                    : r.videos.length === 0 ? (r.unplayable ? `${r.unplayable} video${r.unplayable === 1 ? '' : 's'} still encoding or failed` : 'Empty on Bunny')
                    : r.usedBy.length ? `In ${r.usedBy.map(p => p.title).join(', ')}`
                    : r.similar.length ? `Maybe ${r.similar.map(p => p.title).join(', ')}`
                    : r.twins.length ? `Like the collection ${r.twins.join(', ')}`
                    : `${r.videos.length} video${r.videos.length === 1 ? '' : 's'}${r.draft.description.trim() ? ' · ready' : ''}`;
                  return (
                    <div key={id} className={`flex items-center gap-2 rounded-lg px-2 ${activeId === id ? 'bg-white/10' : 'hover:bg-white/5'}`}>
                      <input type="checkbox" aria-label={`Select ${r.draft.title}`} disabled={working || !!st.published || !r.videos.length}
                        checked={checked.has(id)}
                        onChange={() => setChecked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; })}
                        className="w-4 h-4 accent-violet-500 shrink-0 disabled:opacity-30" />
                      <button type="button" onClick={() => setActiveId(id)} className="flex-1 min-w-0 flex items-center gap-2.5 py-2 text-left">
                        <span className="w-14 h-9 rounded bg-black/60 shrink-0 overflow-hidden flex items-center justify-center">
                          {thumb ? <img src={thumb} alt="" loading="lazy" onError={e => retryBunnyThumbnail(e.currentTarget)} className="w-full h-full object-cover" /> : <Folder className="w-4 h-4 text-white/25" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm text-white truncate">{r.draft.title || r.collection.name}</span>
                          <span className={`block text-xs truncate ${st.published ? 'text-emerald-400' : st.error ? 'text-red-300' : isDuplicate(r) ? 'text-amber-300/80' : 'text-white/40'}`}>{note}</span>
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
              {counts.new + counts.check > 0 && (
                <div className="border-t border-white/10 p-3 space-y-2">
                  <div className="flex justify-between text-xs text-white/50">
                    <span>{selected.length} selected</span>
                    <button type="button" disabled={working} className="text-xs hover:text-white disabled:opacity-40"
                      onClick={() => setChecked(selected.length ? new Set() : new Set(rows.filter(r => isNew(r) && r.videos.length > 0 && !state[r.collection.guid]?.published).map(r => r.collection.guid)))}>
                      {selected.length ? 'Clear' : 'Select all new'}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={working || !needText.length} onClick={() => runBulk('ai')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs bg-white/8 hover:bg-white/15 text-white disabled:opacity-40">
                      {bulk === 'ai' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}Write text{needText.length > 0 && ` (${needText.length})`}
                    </button>
                    <button type="button" disabled={working || !readyToPublish.length} onClick={() => runBulk('publish')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40">
                      {bulk === 'publish' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Publish{readyToPublish.length > 0 && ` (${readyToPublish.length})`}
                    </button>
                  </div>
                  {supportsHidden && (
                    <button type="button" disabled={working || !readyToPublish.length} onClick={() => runBulk('hide')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs bg-white/8 hover:bg-white/15 text-white disabled:opacity-40">
                      {bulk === 'hide' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Save as hidden{readyToPublish.length > 0 && ` (${readyToPublish.length})`}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Draft */}
            <div key={activeId} className={`${active ? 'block' : 'hidden md:block'} flex-1 min-w-0 overflow-y-auto`}>
              {active ? renderEditor(active) : (
                <div className="h-full flex items-center justify-center text-sm text-white/40 p-8 text-center">Choose a collection to review its draft.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {preview && (
        <div className="fixed inset-0 z-[9995] bg-black/90 flex items-center justify-center p-4" onClick={() => setPreview('')}>
          <button type="button" aria-label="Close preview" className="absolute top-4 right-4 p-2 rounded-lg bg-white/10 text-white"><X className="w-5 h-5" /></button>
          <iframe src={`${preview}?autoplay=true`} title="Video preview" allow="autoplay; fullscreen" allowFullScreen className="w-full max-w-5xl aspect-video max-h-full rounded-lg bg-black" />
        </div>
      )}
    </div>
  );
}
