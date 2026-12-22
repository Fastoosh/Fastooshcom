// Types and helpers shared by the admin screens — split out of pages/Admin.tsx.
import { type StudioProfile } from './StudioProfileEditor';
import {
  LayoutDashboard, Clapperboard, Film, AudioLines, Wrench, Users, House, FileText, Star, Puzzle,
  Inbox, ChartColumn, Target, KeyRound, Megaphone,
  Image as ImageIcon, Search, Palette, Languages, BookOpen, Settings as SettingsIcon, Scale, History, TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';

export const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

// Helper function to create URL-friendly slug
export const createSlug = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/--+/g, '-') // Replace multiple hyphens with single
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
};

// Module-level constant shared by SettingsForm and inline category/status panels
export const STATUS_COLOR_OPTIONS = [
  { name: 'purple', label: 'Purple', classes: 'from-purple-500 to-violet-500' },
  { name: 'green',  label: 'Green',  classes: 'from-green-500 to-emerald-500' },
  { name: 'amber',  label: 'Amber',  classes: 'from-yellow-500 to-orange-500' },
  { name: 'cyan',   label: 'Cyan',   classes: 'from-cyan-500 to-blue-400' },
  { name: 'pink',   label: 'Pink',   classes: 'from-pink-500 to-fuchsia-500' },
  { name: 'red',    label: 'Red',    classes: 'from-red-500 to-rose-400' },
];

export interface Project {
  id: string;
  slug?: string;
  title: string;
  description: string;
  category: string;
  /** All categories, main one first. Missing until the database has the column. */
  categories?: string[] | null;
  year: number | null;
  imageUrl: string;
  videoUrl: string;
  tags: string[];
  featured: boolean;
  client?: string;
  goal?: string;
  approach?: string;
  deliverables?: string[];
  outcome?: string;
  screenshots?: string[];
  /** Kept off the public site. Missing until the database has the column. */
  hidden?: boolean;
}

export const adminHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${publicAnonKey}`,
  'X-Admin-Token': localStorage.getItem('admin_token') ?? '',
});

/** Every project, hidden ones included. `supportsHidden` is false until the
 *  server and database have been updated for the Hidden switch. */
export async function fetchAdminProjects(retries = 0): Promise<{ projects: Project[]; supportsHidden: boolean }> {
  const res = await fetchWithRetry(`${API_BASE}/projects?all=1`, { headers: adminHeaders(), cache: 'no-store' }, retries);
  const json = await res.json().catch(() => ({}));
  return { projects: json?.data ?? [], supportsHidden: json?.supportsHidden === true };
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  category: string;
  toolCategory?: string;
  imageUrl: string;
  featured: boolean;
  slug?: string;
  faqs?: Array<{ question: string; answer: string }>;
  versions?: ToolVersion[];
  richFeatures?: Array<{ id: string; title: string; description: string; screenshots: string[]; featured?: boolean }>;
  [key: string]: any; // allow extra fields from API (tagline, demoUrl, etc.)
}

export interface ToolVersion {
  id: string;
  versionType: string;
  pricingModel: 'subscription' | 'lifetime';
  monthlyPrice?: string;
  yearlyPrice?: string;
  lifetimePrice?: string;
  downloadUrl: string;
  tagline?: string;
  features?: string[];
  whatsIncluded?: string[];
  howItWorks?: Array<{ title: string; description: string }>;
  systemRequirements?: string;
  demoUrl?: string;
  color?: string;
  includedFeatureIds?: string[];
  [key: string]: any;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  imageUrl: string;
  socialLinks: Record<string, string>;
}

export interface Settings {
  id?: string;
  heroVideoUrl?: string; // legacy fields still read by the settings form
  aboutText?: string;
  showreelUrl?: string;
  faviconUrl?: string;
  siteUrl?: string;
  defaultOgImage?: string;
  studioProfile?: StudioProfile;
  deployHookUrl?: string;
  calendlyUrl?: string;
  contactEmail?: string;
  emailReplyTo?: string;
  projectCategories?: string[];
  toolCategories?: string[];
  toolStatuses?: { label: string; color: string }[];
  clientLogos?: { name: string; imageUrl?: string }[];
  marqueeSpeed?: number;
  socialLinks?: {
    linkedin?: string;
    instagram?: string;
    twitter?: string;
    dribbble?: string;
    behance?: string;
    tiktok?: string;
  };
  geminiApiKey?: string;
  geminiModel?: string;
  geminiPaidTier?: boolean;
  downloadFollowUpEmail?: boolean;
  weeklySummaryEmail?: boolean;
}

// Admin sidebar navigation (shared by the desktop sidebar, the mobile drawer
// and the mobile top bar's current-section title).
export type AdminNavItem = { value: string; label: string; icon: LucideIcon; danger?: boolean };
export const ADMIN_NAV: { label: string; items: AdminNavItem[] }[] = [
  { label: 'Content', items: [
    { value: 'dashboard',  label: 'Dashboard',  icon: LayoutDashboard },
    { value: 'projects',   label: 'Projects',   icon: Clapperboard },
    { value: 'social',     label: 'Social video', icon: Film },
    { value: 'showreel',   label: 'Showreel',   icon: AudioLines },
    { value: 'tools',      label: 'Tools',      icon: Wrench },
    { value: 'team',       label: 'Team',       icon: Users },
    { value: 'home',       label: 'Home',       icon: House },
    { value: 'workwithus', label: 'Page Text',  icon: FileText },
    { value: 'usecases',   label: 'Use cases',  icon: Puzzle },
  ] },
  { label: 'Audience', items: [
    { value: 'messages',  label: 'Inbox',     icon: Inbox },
    { value: 'traffic',   label: 'Visitors',  icon: ChartColumn },
    { value: 'leads',     label: 'Leads',     icon: Target },
    { value: 'reviews',   label: 'Reviews',   icon: Star },
    { value: 'licenses',  label: 'Licenses',  icon: KeyRound },
    { value: 'broadcast', label: 'Broadcast', icon: Megaphone },
  ] },
  { label: 'Site', items: [
    { value: 'media',        label: 'Media',        icon: ImageIcon },
    { value: 'seo',          label: 'SEO',          icon: Search },
    { value: 'style',        label: 'Style',        icon: Palette },
    { value: 'translations', label: 'Translations', icon: Languages },
    { value: 'guide',        label: 'Guide',        icon: BookOpen },
    { value: 'settings',     label: 'Settings',     icon: SettingsIcon },
    { value: 'legal',        label: 'Legal',        icon: Scale },
    { value: 'activity',     label: 'Activity',     icon: History },
  ] },
  { label: 'Danger', items: [
    { value: 'reset', label: 'Reset', icon: TriangleAlert, danger: true },
  ] },
];

export const ADMIN_TAB_VALUES = new Set(ADMIN_NAV.flatMap(g => g.items.map(i => i.value)));

export async function fetchWithRetry(url: string, options: RequestInit, retries = 1): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch (err) {
    if (retries > 0) {
      console.warn('Fetch failed, retrying in 2 s…', err);
      await new Promise(resolve => setTimeout(resolve, 2000));
      return fetchWithRetry(url, options, retries - 1);
    }
    throw err;
  }
}

// ── CSV export ──────────────────────────────────────────────────────────────
type CsvCell = string | number | boolean | null | undefined;

/** Downloads a CSV file. Starts with a UTF-8 mark so Excel shows accents and
 *  Arabic correctly; cells that start with = + - @ get a leading ' so a
 *  spreadsheet never runs them as a formula. File: fastoosh-<name>-<date>.csv */
export function downloadCSV(name: string, header: string[], rows: CsvCell[][]) {
  const cell = (v: CsvCell) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = '﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `fastoosh-${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
