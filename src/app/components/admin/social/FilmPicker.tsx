// Choose which film plays in which tile: the grid on the left, the project's
// films on the right. Drag a film onto a tile, or click a film then a tile.
// Films can be left out (another language version of the same design), and
// the tiles filled again automatically with the films still in use.
import { useEffect, useMemo, useState } from 'react';
import { Ban, Check, Loader2, RefreshCw, X } from 'lucide-react';
import { analyse, bestMoments, layout, type Clip, type Recipe } from './reel';
import { useFilmFrame, useMomentFrame } from './frames';

function FilmThumb({ video, at }: { video: string; at?: number }) {
  const src = useFilmFrame(video, at);
  return src ? <img src={src} alt="" className="w-full h-full object-cover" draggable={false} /> : <Loader2 className="absolute inset-0 m-auto w-4 h-4 text-white/40 animate-spin" />;
}

const name = (videos: string[], v: string) => { const i = videos.indexOf(v); return i === 0 ? 'Main video' : `Video ${i + 1}`; };

function Slot({ clip, label, busy, target, onDrop, onClick, onDragStart }: {
  clip: Clip | undefined; label: string; busy: boolean; target: boolean;
  onDrop: (e: React.DragEvent) => void; onClick: () => void; onDragStart: (e: React.DragEvent) => void;
}) {
  const src = useMomentFrame(clip);
  const [over, setOver] = useState(false);
  return (
    <button type="button" draggable={!!clip} onDragStart={onDragStart} onClick={onClick}
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={e => { setOver(false); onDrop(e); }}
      className={`absolute overflow-hidden rounded bg-black ring-inset transition-shadow ${over ? 'ring-4 ring-violet-400' : target ? 'ring-2 ring-violet-400/70 hover:ring-4' : 'ring-1 ring-white/10 hover:ring-white/40'}`}
      style={{ inset: 0 }}>
      {src && <img src={src} alt="" className="w-full h-full object-cover" draggable={false} />}
      <span className="absolute left-1 bottom-1 rounded bg-black/70 px-1 text-[10px] text-white">{label}</span>
      {busy && <span className="absolute inset-0 grid place-items-center bg-black/50"><Loader2 className="w-5 h-5 text-white animate-spin" /></span>}
    </button>
  );
}

export function FilmPicker({ recipe, videos, excluded, twinOf, moments, onTiles, onExcluded, onRefill, refilling, onClose }: {
  recipe: Recipe; videos: string[]; excluded: string[]; twinOf: Record<string, string>;
  /** The middle of each film's best moment, when found. */
  moments: Record<string, number>;
  onTiles: (tiles: Clip[][]) => void; onExcluded: (list: string[]) => void;
  onRefill: (excluded?: string[]) => void; refilling: boolean; onClose: () => void;
}) {
  const [screen, setScreen] = useState(0);
  const [held, setHeld] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');
  const { W, H, cells } = layout(recipe);
  const n = recipe.cols * recipe.rows;
  const tiles = recipe.tiles.slice(0, n);
  const screens = Math.max(1, ...tiles.map(c => c.length));
  const at = (k: number) => tiles[k]?.[Math.min(screen, tiles[k].length - 1)];
  const uses = useMemo(() => {
    const m: Record<string, number> = {};
    tiles.forEach(c => c.forEach(x => { m[x.video] = (m[x.video] ?? 0) + 1; }));
    return m;
  }, [tiles]);
  const twins = Object.keys(twinOf).filter(v => videos.includes(v));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') (held ? setHeld(null) : onClose()); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [held, onClose]);

  /** Puts a film in tile k on this screen, at a good moment not used yet. */
  const place = async (k: number, video: string) => {
    setBusy(k); setError('');
    try {
      const current = at(k);
      const length = current?.length ?? 3;
      const a = await analyse(video);
      const options = bestMoments(a, (uses[video] ?? 0) + 2, length);
      const taken = (c: Clip) => tiles.some((t, kk) => t.some((x, i) => x.video === video && Math.abs(x.start - c.start) < 0.5 && !(kk === k && i === screen)));
      const pick = options.find(c => !taken(c)) ?? options[0];
      const next = tiles.map(c => [...c]);
      while (next[k].length <= screen) next[k].push({ ...next[k][next[k].length - 1] ?? pick });
      next[k][screen] = { ...pick, length };
      onTiles(next);
    } catch {
      setError(`${name(videos, video)} could not be read.`);
    } finally { setBusy(null); }
  };
  const swap = (a: number, b: number) => {
    if (a === b) return;
    const next = tiles.map(c => [...c]);
    const sa = Math.min(screen, next[a].length - 1), sb = Math.min(screen, next[b].length - 1);
    [next[a][sa], next[b][sb]] = [next[b][sb], next[a][sa]];
    onTiles(next);
  };
  const drop = (k: number) => (e: React.DragEvent) => {
    e.preventDefault();
    const film = e.dataTransfer.getData('text/x-film');
    const from = e.dataTransfer.getData('text/x-tile');
    if (film) place(k, film);
    else if (from !== '') swap(Number(from), k);
  };
  const toggle = (v: string) => onExcluded(excluded.includes(v) ? excluded.filter(x => x !== v) : [...excluded, v]);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Choose the films">
      <div className="mx-auto max-w-7xl rounded-2xl border border-white/10 bg-[#141225] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">Choose the films</h3>
            <p className="text-xs text-white/50 mt-1 max-w-2xl">Drag a film onto a tile, or click a film then click a tile. Drag one tile onto another to swap them. Each film starts at its best moment not used yet. Films you leave out are not used when the tiles are filled automatically.</p>
          </div>
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 text-white text-sm"><Check className="w-4 h-4" />Done</button>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {/* Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-xs text-white/60 mr-1">Screen</span>
              {Array.from({ length: screens }, (_, s) => (
                <button key={s} type="button" aria-pressed={screen === s} onClick={() => setScreen(s)}
                  className={`w-8 h-7 rounded-md text-xs ${screen === s ? 'bg-violet-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{s + 1}</button>
              ))}
            </div>
            <div className="relative mx-auto rounded-lg" style={{ background: recipe.background, aspectRatio: `${W} / ${H}`, width: `min(100%, calc(58vh * ${W / H}))` }}>
              {cells.map((c, k) => {
                const clip = at(k);
                return (
                  <div key={k} className="absolute" style={{ left: `${(c.x / W) * 100}%`, top: `${(c.y / H) * 100}%`, width: `${(c.w / W) * 100}%`, height: `${(c.h / H) * 100}%` }}>
                    <Slot clip={clip} label={clip ? `${k + 1} · ${name(videos, clip.video)}` : `${k + 1}`} busy={busy === k} target={!!held}
                      onDrop={drop(k)} onDragStart={e => e.dataTransfer.setData('text/x-tile', String(k))}
                      onClick={() => { if (held) { place(k, held); setHeld(null); } }} />
                  </div>
                );
              })}
            </div>
            {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
          </div>

          {/* Films */}
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap gap-2">
              {twins.length > 0 && (
                <button type="button" onClick={() => { const list = [...new Set([...excluded, ...twins])]; onExcluded(list); onRefill(list); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-white/80 border border-white/15 hover:text-white">
                  <Ban className="w-3.5 h-3.5" />Leave out the {twins.length} look-alikes
                </button>
              )}
              <button type="button" onClick={() => onRefill()} disabled={refilling}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-white/80 border border-white/15 hover:text-white disabled:opacity-50">
                {refilling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}Fill every tile again with the films in use
              </button>
            </div>
            <p className="text-xs text-white/50">{videos.length - excluded.length} of {videos.length} films in use{held ? ` · ${name(videos, held)} picked up: click a tile (Esc to cancel)` : ''}</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[62vh] overflow-y-auto pr-1">
              {videos.map(v => {
                const out = excluded.includes(v);
                return (
                  <div key={v} className={`rounded-lg border p-1 ${held === v ? 'border-violet-400 bg-violet-500/15' : 'border-white/10 bg-white/[0.03]'} ${out ? 'opacity-45' : ''}`}>
                    <button type="button" draggable onDragStart={e => e.dataTransfer.setData('text/x-film', v)} onClick={() => setHeld(held === v ? null : v)}
                      title="Drag onto a tile, or click then click a tile" className="relative block w-full aspect-video overflow-hidden rounded bg-black cursor-grab">
                      <FilmThumb video={v} at={moments[v]} />
                      {uses[v] ? <span className="absolute top-1 right-1 rounded bg-violet-600 px-1 text-[10px] text-white">{uses[v]}×</span> : null}
                    </button>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <span className="text-[11px] text-white/80 truncate">{name(videos, v)}</span>
                      <button type="button" onClick={() => toggle(v)} aria-pressed={!out}
                        className={`flex-none rounded px-1.5 py-0.5 text-[10px] ${out ? 'bg-white/10 text-white/70' : 'bg-emerald-600/30 text-emerald-200'}`}>{out ? 'Left out' : 'In use'}</button>
                    </div>
                    {twinOf[v] && <p className="text-[10px] text-amber-200/80 truncate" title="Same pictures as this film: probably another language version">Like {name(videos, twinOf[v])}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="sr-only"><X /></button>
      </div>
    </div>
  );
}
