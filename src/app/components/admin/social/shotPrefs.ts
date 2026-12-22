// Shots the studio never wants to see again (third-party footage, a weak take)
// and favourite shots, used first. Shared by Social video and Showreel, and
// kept on the server so every computer gets the same choices.
import { loadRecord, saveRecord } from './socialStore';

export interface ShotMark { video: string; start: number; end: number }
interface Prefs { blocked: ShotMark[]; favourites: ShotMark[] }

let prefs: Prefs = { blocked: [], favourites: [] };
let loading: Promise<Prefs> | null = null;
const listeners = new Set<() => void>();
const RECORD = '__shots';

export const shotPrefs = () => prefs;
export function onPrefs(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

export function loadShotPrefs() {
  loading ??= loadRecord<Prefs>(RECORD)
    .then(r => { prefs = { blocked: r?.setup?.blocked ?? [], favourites: r?.setup?.favourites ?? [] }; listeners.forEach(f => f()); return prefs; })
    .catch(() => prefs);
  return loading;
}

const overlaps = (list: ShotMark[], video: string, start: number, end: number) =>
  list.some(m => m.video === video && start < m.end - 0.05 && end > m.start + 0.05);
export const isBlocked = (video: string, start: number, end: number) => overlaps(prefs.blocked, video, start, end);
export const isFavourite = (video: string, start: number, end: number) => overlaps(prefs.favourites, video, start, end);

function save() {
  listeners.forEach(f => f());
  return saveRecord(RECORD, { setup: prefs });
}
export function block(m: ShotMark) {
  prefs = { ...prefs, blocked: [...prefs.blocked, m], favourites: prefs.favourites.filter(f => !(f.video === m.video && m.start < f.end && m.end > f.start)) };
  return save();
}
export function unblock(m: ShotMark) { prefs = { ...prefs, blocked: prefs.blocked.filter(b => b !== m) }; return save(); }
export function toggleFavourite(m: ShotMark) {
  const on = isFavourite(m.video, m.start, m.end);
  prefs = { ...prefs, favourites: on ? prefs.favourites.filter(f => !(f.video === m.video && m.start < f.end && m.end > f.start)) : [...prefs.favourites, m] };
  return save();
}
