// Turns Bunny collections into project drafts for the admin importer: which
// video is the main one, what goes in the gallery, and whether a collection is
// already on the site. Pure functions only. Network and UI live in
// components/admin/BunnyImportModal.tsx.

export interface BunnyVideo {
  guid: string;
  title: string;
  length: number;   // seconds
  width: number;
  height: number;
  status: number;
  dateUploaded: string | null;
  thumbnail: string;
  embedUrl: string;
}

export interface BunnyCollection {
  guid: string;
  name: string;
  videoCount: number;
}

export interface ExistingProject {
  id: string;
  title: string;
  slug?: string;
  client?: string;
  category: string;
  videoUrl: string;
  screenshots?: string[];
}

export interface ProjectDraft {
  title: string;
  client: string;
  category: string;
  year: number;
  mainGuid: string;
  coverGuid: string;
  gallery: string[];          // guids, in display order, never includes mainGuid
  description: string;
  goal: string;
  approach: string;
  outcome: string;
  tags: string[];
  deliverables: string[];
}

export interface AnalyzedCollection {
  collection: BunnyCollection;
  videos: BunnyVideo[];       // playable ones, natural title order
  unplayable: number;         // still encoding, or failed
  /** Projects already using at least one of these videos. */
  usedBy: { id: string; title: string }[];
  /** Playable videos no existing project uses. */
  unusedCount: number;
  /** Projects that look like the same work although no video is shared. */
  similar: { id: string; title: string; why: string }[];
  /** Existing projects for the same client (only when nothing looks similar). */
  sameClient: { id: string; title: string }[];
  /** Other collections that look like a copy of this one. */
  twins: string[];
  mainReason: string;
  mainUnsure: boolean;
  /** guid → why it was left out of the gallery */
  leftOut: Record<string, string>;
  /** Plain-language notes on where guessed values came from. */
  guesses: { client?: string; category?: string; year?: string };
  draft: ProjectDraft;
}

// 5 = encoding failed, 6 = upload failed; below 4 = still processing.
export const isPlayable = (v: { status: number }) => v.status >= 4 && v.status !== 5 && v.status !== 6;

export function guidFromUrl(url: string | null | undefined): string | null {
  const m = (url || '').match(/mediadelivery\.net\/(?:embed|play)\/\d+\/([0-9a-f-]+)/i)
    ?? (url || '').match(/b-cdn\.net\/([0-9a-f-]{20,})/i);
  return m ? m[1].toLowerCase() : null;
}

export function guidsOfProject(p: ExistingProject): Set<string> {
  return new Set([p.videoUrl, ...(p.screenshots || [])].map(guidFromUrl).filter((g): g is string => !!g));
}

/** Lowercase words only (any alphabet): accents, punctuation and extensions removed. */
export function normalizeName(s: string): string {
  return s
    .replace(/\.(mp4|mov|webm|avi|mkv|m4v)$/i, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const withoutYear = (s: string) => normalizeName(s).replace(/\b(19|20)\d{2}\b/g, ' ').replace(/\s+/g, ' ').trim();

/** "01 - Green_Smile" → "Green Smile" */
export function titleFromCollection(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/^\s*\d{1,2}\s*[-.)]\s*(?=\D)/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function yearFrom(text: string, currentYear: number): number | null {
  for (const m of text.matchAll(/(?<!\d)(20\d{2})(?!\d)/g)) {
    const y = Number(m[1]);
    if (y >= 2005 && y <= currentYear + 1) return y;
  }
  return null;
}

// ── Main video ───────────────────────────────────────────────────────────────

const MAIN_WORDS = /\b(main|master|final|full|hero|film|principal|complet|complete|aftermovie|after movie|showreel)\b/;
const SECONDARY_WORDS = /\b(teasers?|trailers?|cut ?downs?|shorts?|stor(y|ies)|reels?|vertical|9 ?x? ?16|1x1|4x5|square|loops?|lower ?thirds?|intro|outro|transitions?|bumpers?|stings?|making of|bts|behind the scenes|background)\b/;
const DRAFT_WORDS = /\b(test|tests|draft|wip|old|backup|raw|rush|rushes|unused|do not use)\b/;

export function scoreMain(v: BunnyVideo, all: BunnyVideo[], collectionName: string): { score: number; reasons: string[] } {
  const name = normalizeName(v.title);
  const reasons: string[] = [];
  let score = 0;

  const ratio = v.height > 0 ? v.width / v.height : 0;
  if (ratio > 1.2) { score += 3; reasons.push('landscape'); }
  else if (ratio > 0 && ratio < 0.9) score -= 2;

  const longest = Math.max(1, ...all.map(x => x.length || 0));
  score += 3 * ((v.length || 0) / longest);
  if (all.length > 1 && v.length === longest) reasons.push('longest');
  if (v.length > 0 && v.length < 8) score -= 1.5;

  const main = name.match(MAIN_WORDS);
  if (main) { score += 2; reasons.push(`named “${main[0]}”`); }
  if (SECONDARY_WORDS.test(name)) score -= 2;
  if (DRAFT_WORDS.test(name)) score -= 4;
  if (name && name === normalizeName(collectionName)) { score += 2; reasons.push('same name as the collection'); }
  if (Math.min(v.width, v.height) >= 1080) score += 0.5;

  return { score, reasons };
}

/** Copies of the same upload: same name (ignoring "copy" / "(1)"), length and size. */
const duplicateKey = (v: BunnyVideo) =>
  [normalizeName(v.title.replace(/\(\d+\)|\bcopy\b/gi, '')), Math.round(v.length), v.width, v.height].join('|');

export function pickMain(videos: BunnyVideo[], collectionName: string): { guid: string; reason: string; unsure: boolean } {
  if (!videos.length) return { guid: '', reason: '', unsure: false };
  if (videos.length === 1) return { guid: videos[0].guid, reason: 'the only video', unsure: false };
  // Copies of one upload compete as a single entry, under the shortest name.
  const unique = new Map<string, BunnyVideo>();
  for (const v of videos) {
    const kept = unique.get(duplicateKey(v));
    if (!kept || v.title.length < kept.title.length) unique.set(duplicateKey(v), v);
  }
  const ranked = [...unique.values()]
    .map(v => ({ v, ...scoreMain(v, videos, collectionName) }))
    .sort((a, b) => b.score - a.score || b.v.length - a.v.length);
  return {
    guid: ranked[0].v.guid,
    reason: ranked[0].reasons.join(', ') || 'best overall match',
    unsure: ranked.length > 1 && ranked[0].score - ranked[1].score < 1,
  };
}

// ── Gallery ──────────────────────────────────────────────────────────────────

export function buildGallery(videos: BunnyVideo[], mainGuid: string): { gallery: string[]; leftOut: Record<string, string> } {
  const gallery: string[] = [];
  const leftOut: Record<string, string> = {};
  const seen = new Set<string>();
  const main = videos.find(v => v.guid === mainGuid);
  if (main) seen.add(duplicateKey(main));
  for (const v of videos) {
    if (v.guid === mainGuid) continue;
    const key = duplicateKey(v);
    if (seen.has(key)) { leftOut[v.guid] = 'Duplicate'; continue; }
    seen.add(key);
    if (DRAFT_WORDS.test(normalizeName(v.title))) { leftOut[v.guid] = 'Looks like a draft'; continue; }
    gallery.push(v.guid);
  }
  return { gallery, leftOut };
}

/** Swap the main video; the old main takes the new one's place in the gallery. */
export function changeMain(draft: ProjectDraft, guid: string): ProjectDraft {
  if (guid === draft.mainGuid) return draft;
  const at = draft.gallery.indexOf(guid);
  const gallery = at === -1
    ? [draft.mainGuid, ...draft.gallery].filter(Boolean)
    : draft.gallery.map(g => (g === guid ? draft.mainGuid : g)).filter(Boolean);
  return {
    ...draft,
    mainGuid: guid,
    // The cover follows the main video unless it was set to another one.
    coverGuid: draft.coverGuid === draft.mainGuid ? guid : draft.coverGuid,
    gallery,
  };
}

// ── Category / client ────────────────────────────────────────────────────────

const CATEGORY_HINTS: [RegExp, RegExp][] = [
  [/\b(3d|blender|c4d|cinema 4d)\b/, /3d/i],
  [/\b(vfx|compositing|tracking)\b/, /vfx|effects/i],
  [/\b(ui|ux|app demo|interface)\b/, /\bui\b|\bux\b/i],
  [/\b(logo|branding|brand identity|rebrand)\b/, /brand/i],
  [/\b(motion|animation|animated|explainer|lower ?thirds?|opener|infographic)\b/, /motion/i],
  [/\b(interview|event|aftermovie|after movie|vlog|testimonial|podcast|documentary)\b/, /edit/i],
];

function guessCategory(text: string, categories: string[], projects: ExistingProject[]): { value: string; why: string } {
  for (const [words, cat] of CATEGORY_HINTS) {
    const m = text.match(words);
    const c = m && categories.find(x => cat.test(x));
    if (m && c) return { value: c, why: `Guessed from “${m[0]}” in the video names` };
  }
  const counts = new Map<string, number>();
  for (const p of projects) if (categories.includes(p.category)) counts.set(p.category, (counts.get(p.category) || 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || categories[0] || '';
  return { value: top, why: 'Your most used category' };
}

// ── Possible duplicates ──────────────────────────────────────────────────────

// Words that say nothing about which project it is.
const GENERIC = new Set(['project', 'projects', 'projet', 'video', 'videos', 'film', 'films', 'final', 'the', 'a', 'of', 'for', 'and', 'de', 'du', 'des', 'la', 'le', 'les', 'et', 'series', 'campaign', 'new']);

const nameWords = (s: string): string[] => {
  const all = withoutYear(s).split(' ').filter(Boolean);
  const useful = all.filter(w => !GENERIC.has(w));
  return useful.length ? useful : all;
};
const within = (a: string[], b: string[]) => a.length > 0 && a.every(w => b.includes(w));
const yearIn = (s: string) => normalizeName(s).match(/\b(?:19|20)\d{2}\b/)?.[0];
/** "Conference 2024" and "Conference 2025" are different work. */
const yearsDiffer = (a: string, b: string) => !!yearIn(a) && !!yearIn(b) && yearIn(a) !== yearIn(b);

function sameWorkByName(a: string, b: string): boolean {
  if (yearsDiffer(a, b)) return false;
  const x = nameWords(a), y = nameWords(b);
  // Joined comparison catches "Open Sesame" / "OpenSesame".
  return within(x, y) || within(y, x) || (x.length > 0 && x.join('') === y.join(''));
}

function findSimilar(title: string, videos: BunnyVideo[], projects: ExistingProject[], library: Map<string, BunnyVideo>): AnalyzedCollection['similar'] {
  const keys = new Set(videos.filter(v => v.length > 0).map(duplicateKey));
  const found: AnalyzedCollection['similar'] = [];
  const add = (p: ExistingProject, why: string) => found.push({ id: p.id, title: p.title.trim(), why });
  for (const p of projects) {
    const copies = [...guidsOfProject(p)].filter(g => { const v = library.get(g); return !!v && keys.has(duplicateKey(v)); }).length;
    // Yearly editions may reuse a clip or two; that alone doesn't make them the same.
    const enough = yearsDiffer(title, p.title) ? copies >= keys.size / 2 : true;
    if (copies && enough) add(p, `${copies} video${copies === 1 ? ' has' : 's have'} the same name, length and size`);
    else if (sameWorkByName(title, p.title)) add(p, 'similar name');
  }
  if (found.length) return found;
  // Collection named after the client alone, or client plus part of the title.
  const words = nameWords(title);
  for (const p of projects) {
    const full = `${p.title} ${p.client || ''}`;
    if (!yearsDiffer(title, p.title) && within(words, nameWords(full))) add(p, `named after the client, ${(p.client || '').trim()}`);
  }
  return found;
}

/** Fill in `twins`: collections with the same name, or mostly the same videos. */
export function markTwins(rows: AnalyzedCollection[]): AnalyzedCollection[] {
  const keys = rows.map(r => new Set(r.videos.filter(v => v.length > 0).map(duplicateKey)));
  return rows.map((r, i) => ({
    ...r,
    twins: rows.filter((o, j) => {
      if (i === j || !r.videos.length || !o.videos.length) return false;
      const shared = [...keys[i]].filter(k => keys[j].has(k)).length;
      const smaller = Math.min(keys[i].size, keys[j].size);
      return normalizeName(r.draft.title) === normalizeName(o.draft.title) || (smaller > 0 && shared / smaller >= 0.5);
    }).map(o => o.collection.name),
  }));
}

// ── Whole collection ─────────────────────────────────────────────────────────

export function analyzeCollection(
  collection: BunnyCollection,
  allVideos: BunnyVideo[],
  projects: ExistingProject[],
  categories: string[],
  currentYear = new Date().getFullYear(),
  /** Every video in the library by lowercase guid, to spot re-uploaded copies. */
  library: Map<string, BunnyVideo> = new Map(),
): AnalyzedCollection {
  const videos = allVideos
    .filter(isPlayable)
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));

  const guids = new Set(allVideos.map(v => v.guid.toLowerCase()));
  const used = new Set<string>();
  const usedBy = projects.filter(p => {
    const shared = [...guidsOfProject(p)].filter(g => guids.has(g));
    shared.forEach(g => used.add(g));
    return shared.length > 0;
  });

  const title = titleFromCollection(collection.name);
  const name = normalizeName(title);
  const similar = usedBy.length ? [] : findSimilar(title, videos, projects, library);

  // Another edition of the same thing ("Berry Conference 2024" / "… 2025")
  // almost always has the same client and category.
  const series = withoutYear(title);
  const sibling = series.length >= 3
    ? usedBy[0] ?? projects.find(p => withoutYear(p.title) === series) ?? projects.find(p => p.id === similar[0]?.id)
    : usedBy[0];
  const padded = ` ${name} `;
  const namedClient = projects
    .map(p => (p.client || '').trim())
    .filter(c => normalizeName(c).length >= 3 && normalizeName(c) !== 'internal')
    .sort((a, b) => b.length - a.length)
    .find(c => padded.includes(` ${normalizeName(c)} `));

  const guesses: AnalyzedCollection['guesses'] = {};
  let client = '';
  if (sibling?.client) { client = sibling.client.trim(); guesses.client = `Same as “${sibling.title.trim()}”`; }
  else if (namedClient) { client = namedClient; guesses.client = 'Existing client found in the collection name'; }

  let category: string;
  if (sibling && categories.includes(sibling.category)) {
    category = sibling.category;
    guesses.category = `Same as “${sibling.title.trim()}”`;
  } else {
    const text = [title, ...videos.map(v => v.title)].map(normalizeName).join(' ');
    const g = guessCategory(text, categories, projects);
    category = g.value;
    guesses.category = g.why;
  }

  let year = yearFrom(collection.name, currentYear);
  if (year === null) {
    year = videos.map(v => yearFrom(v.title, currentYear)).find(y => y !== null) ?? null;
    guesses.year = year === null ? 'No year found, using the current one' : 'Found in a video name';
  }

  const main = pickMain(videos, title);
  const { gallery, leftOut } = buildGallery(videos, main.guid);

  return {
    collection,
    videos,
    unplayable: allVideos.length - videos.length,
    usedBy: usedBy.map(p => ({ id: p.id, title: p.title.trim() })),
    unusedCount: videos.filter(v => !used.has(v.guid.toLowerCase())).length,
    similar,
    sameClient: usedBy.length || similar.length || !client ? []
      : projects.filter(p => normalizeName(p.client || '') === normalizeName(client)).map(p => ({ id: p.id, title: p.title.trim() })),
    twins: [],
    mainReason: main.reason,
    mainUnsure: main.unsure,
    leftOut,
    guesses,
    draft: {
      title,
      client,
      category,
      year: year ?? currentYear,
      mainGuid: main.guid,
      coverGuid: main.guid,
      gallery,
      description: '', goal: '', approach: '', outcome: '', tags: [], deliverables: [],
    },
  };
}

/** What still blocks a draft from being published; empty when it's ready. */
export function missingFields(d: ProjectDraft): string[] {
  const out: string[] = [];
  if (!d.title.trim()) out.push('title');
  if (!d.category.trim()) out.push('category');
  if (!(d.year >= 1900 && d.year <= 2100)) out.push('year');
  if (!d.mainGuid) out.push('main video');
  if (!d.description.trim()) out.push('description');
  return out;
}

/** First free slug: "name", "name-2", "name-3"… (slugs are unique in the database). */
export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = base || 'project';
  let slug = root;
  for (let n = 2; taken.has(slug); n++) slug = `${root}-${n}`;
  return slug;
}

/** Context for the AI writer. It can't watch the videos, so it only gets facts. */
export function aiInstructionFor(videos: BunnyVideo[], draft: ProjectDraft): string {
  const included = videos.filter(v => v.guid === draft.mainGuid || draft.gallery.includes(v.guid));
  const line = (v: BunnyVideo) => {
    const shape = v.width > v.height * 1.2 ? 'landscape' : v.height > v.width * 1.1 ? 'vertical' : 'square';
    return `${v.title.replace(/["\n]/g, ' ').slice(0, 90)} (${Math.round(v.length)}s, ${shape}${v.guid === draft.mainGuid ? ', main video' : ''})`;
  };
  return [
    `Year: ${draft.year}.`,
    `The project contains ${included.length} video${included.length === 1 ? '' : 's'}: ${included.slice(0, 40).map(line).join('; ')}.`,
    'Base the deliverables on that list.',
    'You have not seen the footage: do not invent statistics, results, quotes, awards or client reactions. Keep the outcome to what was delivered.',
  ].join(' ');
}
