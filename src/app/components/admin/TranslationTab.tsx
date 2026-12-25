import { useState, useEffect, useCallback, useMemo } from 'react';
import { PageTextTranslations } from './PageTextTranslations';
import { PAGES, type PageId } from '../../utils/pageContent';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../ui/button';
import {
  Sparkles, Save, CheckCircle2, AlertCircle, Loader2,
  Globe, RefreshCw, ChevronDown, ChevronRight, Languages,
  Eye, EyeOff, FileText, Shield, RotateCcw, AlertTriangle,
} from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { adminHeaders } from './adminShared';
import { bustTranslationCache } from '../../utils/translations';
import { demoDefaults, demoTexts } from '../../utils/toolDemo';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

type Lang = 'fr' | 'ar';
type ContentType = 'home' | 'projects' | 'tools' | 'team' | 'categories' | 'legal' | 'pages';

const LANG_CONFIG: Record<Lang, { label: string; name: string; flag: string }> = {
  fr: { label: 'FR', name: 'French',  flag: '🇫🇷' },
  ar: { label: 'AR', name: 'Arabic',  flag: '🇸🇦' },
};

const CONTENT_TYPES: { key: ContentType; label: string }[] = [
  { key: 'home',       label: 'Home Content' },
  { key: 'projects',   label: 'Projects'     },
  { key: 'tools',      label: 'Tools'        },
  { key: 'team',       label: 'Team'         },
  { key: 'categories', label: 'Categories'   },
  { key: 'legal',      label: '⚖️ Legal Pages' },
  { key: 'pages',      label: '📄 Page Text' },
];

// ─── Legal page config ─────────────────────────────────────────────────────
interface LegalPageDef {
  key: 'termsContent' | 'privacyContent' | 'refundsContent' | 'disclaimerContent';
  label: string;
  icon: React.ReactNode;
  accent: string;
}

const LEGAL_PAGES: LegalPageDef[] = [
  { key: 'termsContent',      label: 'Terms of Service',  icon: <FileText className="w-4 h-4" />,     accent: 'purple' },
  { key: 'privacyContent',    label: 'Privacy Policy',    icon: <Shield className="w-4 h-4" />,       accent: 'green'  },
  { key: 'refundsContent',    label: 'Refund Policy',     icon: <RotateCcw className="w-4 h-4" />,    accent: 'blue'   },
  { key: 'disclaimerContent', label: 'Disclaimer',        icon: <AlertTriangle className="w-4 h-4" />, accent: 'amber'  },
];

// ─── Flat row ──────────────────────────────────────────────────────────────
interface FlatField {
  key: string;        // unique dotted path used as translation key
  label: string;      // human label for the table
  section: string;    // collapsible group header
  enValue: string;    // English source
  multiline: boolean;
}

// ─── Flatten helpers ───────────────────────────────────────────────────────

// ─── Translatable-field guards ─────────────────────────────────────────────

/** Exact key names that are never human-readable text. */
const SKIP_KEYS = new Set([
  'id', '_id', 'slug', 'key', 'hash', 'token',
  'url', 'href', 'src', 'link', 'path', 'route',
  'order', 'index', 'position', 'sort', 'rank',
  'createdAt', 'updatedAt', 'deletedAt', 'publishedAt',
  // Version-specific non-translatable fields
  'color', 'pricingModel', 'monthlyPrice', 'yearlyPrice', 'lifetimePrice',
  'pricingDisplay', 'downloadUrl', 'lifetimeBuyUrl', 'lemonSqueezyVariantId',
  'versionTypeOriginal', 'includedFeatureIds', 'licenseType', 'screenshots',
  // Old plan fields the site no longer shows
  'whatsIncluded', 'activationSteps',
]);

/** Key suffixes that signal IDs or URLs regardless of prefix. */
const SKIP_SUFFIXES = [
  'Id', 'Url', 'URL', 'Href', 'Src', 'Link',
  'Path', 'Slug', 'Hash', 'Token', 'Key',
];

/** Returns false for keys that represent IDs, URLs or technical metadata. */
function isTranslatableKey(key: string): boolean {
  if (SKIP_KEYS.has(key)) return false;
  if (SKIP_SUFFIXES.some(s => key.endsWith(s))) return false;
  return true;
}

/** Returns false for string values that are obviously not human-readable text. */
function isTranslatableValue(val: string): boolean {
  if (!val.trim()) return false;
  // URLs
  if (new RegExp('^https?://', 'i').test(val)) return false;
  // UUIDs
  if (new RegExp('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', 'i').test(val)) return false;
  // Pure numbers / semver
  if (new RegExp('^\\d+(\\.\\d+)*$').test(val)) return false;
  // Hex colors (#abc123 or #abc)
  if (new RegExp('^#[0-9a-f]{3}([0-9a-f]{3})?$', 'i').test(val)) return false;
  // Prices ($99, $99.99, €50, etc.)
  if (new RegExp('^[$€£¥]\\d+(\\.\\d{2})?$').test(val)) return false;
  return true;
}

function flattenHome(src: Record<string, any>): FlatField[] {
  const rows: FlatField[] = [];
  const add = (key: string, label: string, section: string, multiline = false) => {
    const val = key.split('.').reduce((o, k) => o?.[k], src);
    if (typeof val === 'string' && isTranslatableKey(key) && isTranslatableValue(val)) rows.push({ key, label, section, enValue: val, multiline });
  };

  (src.processSteps ?? []).forEach((_: any, i: number) => {
    add(`processSteps.${i}.title`,       `Step ${i + 1} Title`,       'Process');
    add(`processSteps.${i}.description`, `Step ${i + 1} Description`, 'Process', true);
  });
  (src.turnaroundRows ?? []).forEach((_: any, i: number) => {
    add(`turnaroundRows.${i}.label`, `Row ${i + 1} Label`, 'Turnaround');
    add(`turnaroundRows.${i}.time`,  `Row ${i + 1} Time`,  'Turnaround');
  });
  add('turnaroundNote',     'Footer Note',        'Turnaround', true);
  add('ctaSubtitle',        'Contact sentence',   'End of the page', true);
  return rows;
}

function flattenCategories(src: {
  projectCategories: string[];
  toolCategories: string[];
  toolStatuses: string[];
}): FlatField[] {
  const rows: FlatField[] = [];

  (src.projectCategories || []).forEach((cat) => {
    if (typeof cat !== 'string') return;
    rows.push({
      key: `projectCategories.${cat}`,
      label: cat,
      section: 'Project Categories',
      enValue: cat,
      multiline: false,
    });
  });

  (src.toolCategories || []).forEach((cat) => {
    if (typeof cat !== 'string') return;
    rows.push({
      key: `toolCategories.${cat}`,
      label: cat,
      section: 'Tool Categories',
      enValue: cat,
      multiline: false,
    });
  });

  (src.toolStatuses || []).forEach((label) => {
    if (typeof label !== 'string') return;
    rows.push({
      key: `toolStatuses.${label}`,
      label,
      section: 'Tool Statuses',
      enValue: label,
      multiline: false,
    });
  });

  return rows;
}

function flattenItems(
  items: any[],
  fields: { key: string; label: string; multiline?: boolean }[],
  idKey = 'id',
  titleKey = 'name',
): FlatField[] {
  const rows: FlatField[] = [];
  for (const item of items) {
    const section = item[titleKey] || item.title || item.name || item.id;
    for (const f of fields) {
      const keys = f.key.split('.');
      let val: any = item;
      
      // Navigate nested keys
      for (const k of keys) {
        if (val == null) break;
        val = val[k];
      }
      
      // Handle arrays
      if (Array.isArray(val)) {
        // Empty array - show at least a placeholder for top-level translatable arrays
        if (val.length === 0 && keys.length === 1) {
          // Skip empty arrays - they would just clutter the UI
          continue;
        }
        
        val.forEach((arrItem: any, i: number) => {
          if (typeof arrItem === 'string') {
            // Simple string array — skip non-translatable values
            if (!isTranslatableValue(arrItem)) return;
            rows.push({
              key: `${item[idKey]}.${f.key}.${i}`,
              label: `${f.label} ${i + 1}`,
              section,
              enValue: arrItem,
              multiline: f.multiline ?? false,
            });
          } else if (typeof arrItem === 'object' && arrItem !== null) {
            // Array of objects - flatten each field, skipping IDs/URLs
            for (const [subKey, subVal] of Object.entries(arrItem)) {
              if (!isTranslatableKey(subKey)) continue;
              if (typeof subVal === 'string') {
                if (!isTranslatableValue(subVal)) continue;
                // Paid plans keep their name in every language (it must match Gumroad).
                if (f.key === 'versions' && subKey === 'versionType' && (arrItem.monthlyPrice || arrItem.yearlyPrice || arrItem.lifetimePrice)) continue;
                
                // Enhanced label for version name translations
                let displayLabel = `${f.label} ${i + 1} - ${subKey}`;
                if (f.key === 'versions' && subKey === 'versionType' && arrItem.versionType) {
                  displayLabel = `Plan name: \"${arrItem.versionType}\"`;
                }
                
                rows.push({
                  key: `${item[idKey]}.${f.key}.${i}.${subKey}`,
                  label: displayLabel,
                  section,
                  enValue: subVal,
                  multiline: subKey === 'description' || subKey === 'answer' || subKey === 'bio',
                });
              } else if (Array.isArray(subVal)) {
                // Handle nested arrays (e.g., versions[0].features[], versions[0].whatsIncluded[])
                subVal.forEach((nestedItem: any, j: number) => {
                  if (typeof nestedItem === 'string') {
                    if (!isTranslatableValue(nestedItem)) return;
                    
                    // Better labels for version-level nested arrays
                    let nestedLabel = `${f.label} ${i + 1} - ${subKey} ${j + 1}`;
                    if (f.key === 'versions') {
                      // Clean up labels for version fields
                      const versionName = arrItem.versionType || `Version ${i + 1}`;
                      if (subKey === 'features') {
                        nestedLabel = `${versionName} - Feature ${j + 1}`;
                      } else {
                        nestedLabel = `${versionName} - ${subKey} ${j + 1}`;
                      }
                    }
                    
                    rows.push({
                      key: `${item[idKey]}.${f.key}.${i}.${subKey}.${j}`,
                      label: nestedLabel,
                      section,
                      enValue: nestedItem,
                      multiline: false,
                    });
                  } else if (typeof nestedItem === 'object' && nestedItem !== null) {
                    // Handle array of objects (e.g., richFeatures[])
                    for (const [nestedKey, nestedVal] of Object.entries(nestedItem)) {
                      if (!isTranslatableKey(nestedKey)) continue;
                      if (typeof nestedVal === 'string') {
                        if (!isTranslatableValue(nestedVal)) continue;
                        rows.push({
                          key: `${item[idKey]}.${f.key}.${i}.${subKey}.${j}.${nestedKey}`,
                          label: `${f.label} ${i + 1} - ${subKey} ${j + 1} - ${nestedKey}`,
                          section,
                          enValue: nestedVal,
                          multiline: nestedKey === 'description' || nestedKey === 'title',
                        });
                      }
                    }
                  }
                });
              }
            }
          }
        });
      } else if (typeof val === 'string') {
        if (!isTranslatableKey(f.key) || !isTranslatableValue(val)) continue;
        rows.push({
          key: `${item[idKey]}.${f.key}`,
          label: f.label,
          section,
          enValue: val,
          multiline: f.multiline ?? false,
        });
      } else if (val === undefined || val === null) {
        // Show empty fields for top-level single-value fields (not arrays/objects)
        // This allows translators to see all available fields even if not populated yet
        if (keys.length === 1 && isTranslatableKey(f.key)) {
          rows.push({
            key: `${item[idKey]}.${f.key}`,
            label: f.label,
            section,
            enValue: '', // Empty value will show as placeholder
            multiline: f.multiline ?? false,
          });
        }
      }
    }
  }
  return rows;
}

const PROJECT_FIELDS = [
  { key: 'description',  label: 'Description',  multiline: true },
  { key: 'category',     label: 'Category'     },
  { key: 'client',       label: 'Client'       },
  { key: 'year',         label: 'Year'         },
  { key: 'goal',         label: 'Goal',         multiline: true },
  { key: 'approach',     label: 'Approach',     multiline: true },
  { key: 'outcome',      label: 'Outcome',      multiline: true },
  { key: 'deliverables', label: 'Deliverable',  multiline: false },
];
const TOOL_FIELDS = [
  { key: 'name',              label: 'Name'               },
  { key: 'tagline',           label: 'Tagline',           multiline: true },
  { key: 'description',       label: 'Description',       multiline: true },
  { key: 'systemRequirements',label: 'System Requirements', multiline: true },
  { key: 'howItWorks',        label: 'How It Works',      multiline: false },
  { key: 'faqs',              label: 'FAQ',               multiline: false },
  { key: 'richFeatures',      label: 'Feature',           multiline: false },
  { key: 'versions',          label: 'Plan',              multiline: false },
  { key: 'cardNotes.free',    label: 'Animated card - Free plan'  },
  { key: 'cardNotes.paid',    label: 'Animated card - Paid plans' },
  { key: 'cardNotes.tool',    label: 'Animated card - Tools page' },
  { key: 'cardNotes.demoTitle', label: 'See it work - heading' },
  { key: 'cardNotes.demo',    label: 'See it work - scene' },
];
const TEAM_FIELDS = [
  { key: 'role', label: 'Role' },
  { key: 'bio',  label: 'Bio', multiline: true },
];

// ─── Unflatten: flat translations → nested object to save in KV ─────────────
function unflattenHome(flat: Record<string, string>, src: Record<string, any>): Record<string, any> {
  const r: Record<string, any> = {};
  const sc = (k: string) => { if (flat[k]?.trim()) r[k] = flat[k]; };
  ['heroLine1','heroLine2','heroSubtitle','heroCta1Text','heroCta2Text',
   'testimonialQuote','testimonialAuthor','testimonialRole',
   'featuredHeading','featuredSubtitle','capabilitiesHeading',
   'processHeading','processSubtitle','deliverablesTitle','turnaroundNote',
   'ctaHeading','ctaHeadingGradient','ctaSubtitle'].forEach(sc);
  if (src.capabilities?.length) {
    r.capabilities = src.capabilities.map((_: any, i: number) => ({
      title: flat[`capabilities.${i}.title`] ?? '',
      description: flat[`capabilities.${i}.description`] ?? '',
    }));
  }
  if (src.processSteps?.length) {
    r.processSteps = src.processSteps.map((_: any, i: number) => ({
      title: flat[`processSteps.${i}.title`] ?? '',
      description: flat[`processSteps.${i}.description`] ?? '',
    }));
  }
  if (src.deliverables?.length) {
    r.deliverables = src.deliverables.map((_: any, i: number) => flat[`deliverables.${i}`] ?? '');
  }
  if (src.turnaroundRows?.length) {
    r.turnaroundRows = src.turnaroundRows.map((_: any, i: number) => ({
      label: flat[`turnaroundRows.${i}.label`] ?? '',
      time:  flat[`turnaroundRows.${i}.time`]  ?? '',
    }));
  }
  if (src.ctaBadges?.length) {
    r.ctaBadges = src.ctaBadges.map((_: any, i: number) => flat[`ctaBadges.${i}`] ?? '');
  }
  return r;
}

function unflattenItems(flat: Record<string, string>): Record<string, any> {
  const result: Record<string, any> = {};
  
  for (const [dotKey, val] of Object.entries(flat)) {
    const parts = dotKey.split('.');
    if (parts.length < 2) continue;
    
    const id = parts[0];
    const rest = parts.slice(1);
    
    if (!result[id]) result[id] = {};
    
    // Navigate/create the nested structure
    let current: any = result[id];
    for (let i = 0; i < rest.length - 1; i++) {
      const key = rest[i];
      const nextKey = rest[i + 1];
      
      // If next key is a number, current should be an array
      if (!isNaN(Number(nextKey))) {
        if (!current[key]) current[key] = [];
        const idx = Number(nextKey);
        // If there's more after the index, it's an array of objects
        if (i + 2 < rest.length) {
          if (!current[key][idx]) current[key][idx] = {};
          current = current[key][idx];
          i++; // Skip the index
        } else {
          // It's an array of strings
          current = current[key];
          i++; // Skip the index
        }
      } else {
        if (!current[key]) current[key] = {};
        current = current[key];
      }
    }
    
    // Set the final value
    const lastKey = rest[rest.length - 1];
    if (!isNaN(Number(lastKey))) {
      // Setting an array element
      const idx = Number(lastKey);
      current[idx] = val;
    } else {
      current[lastKey] = val;
    }
  }
  
  return result;
}

function unflattenCategories(flat: Record<string, string>): Record<string, any> {
  // Produce a structured object with three namespaced sub-maps
  const result: Record<string, Record<string, string>> = {
    projectCategories: {},
    toolCategories: {},
    toolStatuses: {},
  };
  for (const [key, val] of Object.entries(flat)) {
    if (!val?.trim()) continue;
    if (key.startsWith('projectCategories.')) {
      result.projectCategories[key.slice('projectCategories.'.length)] = val;
    } else if (key.startsWith('toolCategories.')) {
      result.toolCategories[key.slice('toolCategories.'.length)] = val;
    } else if (key.startsWith('toolStatuses.')) {
      result.toolStatuses[key.slice('toolStatuses.'.length)] = val;
    } else {
      // Backward compat: old flat format keys (no namespace prefix)
      result.projectCategories[key] = val;
    }
  }
  return result;
}

// ─── Flatten stored nested translations → flat for the editor ───────────────
function flattenStoredHome(stored: Record<string, any>): Record<string, string> {
  const r: Record<string, string> = {};
  const put = (k: string) => { if (typeof stored[k] === 'string') r[k] = stored[k]; };
  ['heroLine1','heroLine2','heroSubtitle','heroCta1Text','heroCta2Text',
   'testimonialQuote','testimonialAuthor','testimonialRole',
   'featuredHeading','featuredSubtitle','capabilitiesHeading',
   'processHeading','processSubtitle','deliverablesTitle','turnaroundNote',
   'ctaHeading','ctaHeadingGradient','ctaSubtitle'].forEach(put);
  (stored.capabilities ?? []).forEach((c: any, i: number) => {
    r[`capabilities.${i}.title`]       = c.title ?? '';
    r[`capabilities.${i}.description`] = c.description ?? '';
  });
  (stored.processSteps ?? []).forEach((s: any, i: number) => {
    r[`processSteps.${i}.title`]       = s.title ?? '';
    r[`processSteps.${i}.description`] = s.description ?? '';
  });
  (stored.deliverables ?? []).forEach((d: string, i: number) => { r[`deliverables.${i}`] = d; });
  (stored.turnaroundRows ?? []).forEach((row: any, i: number) => {
    r[`turnaroundRows.${i}.label`] = row.label ?? '';
    r[`turnaroundRows.${i}.time`]  = row.time  ?? '';
  });
  (stored.ctaBadges ?? []).forEach((b: string, i: number) => { r[`ctaBadges.${i}`] = b; });
  return r;
}

function flattenStoredItems(stored: Record<string, any>): Record<string, string> {
  const r: Record<string, string> = {};

  /**
   * Fully recursive: mirrors every path that flattenItems + unflattenItems can produce.
   * Handles:
   *   string          → r[prefix] = value
   *   string[]        → r[prefix.i] = item
   *   object[]        → recurse into each property (including nested arrays/objects)
   *   plain object    → recurse into each property
   */
  const flattenValue = (prefix: string, value: any) => {
    if (typeof value === 'string') {
      r[prefix] = value;
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => {
        if (typeof item === 'string') {
          r[`${prefix}.${i}`] = item;
        } else if (typeof item === 'object' && item !== null) {
          // Recurse into every property — handles versions[0].features[], richFeatures[], etc.
          for (const [key, val] of Object.entries(item)) {
            flattenValue(`${prefix}.${i}.${key}`, val);
          }
        }
      });
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, val] of Object.entries(value)) {
        flattenValue(`${prefix}.${key}`, val);
      }
    }
  };

  for (const [id, fields] of Object.entries(stored)) {
    if (typeof fields === 'object' && fields !== null) {
      for (const [field, val] of Object.entries(fields as Record<string, any>)) {
        flattenValue(`${id}.${field}`, val);
      }
    }
  }

  return r;
}

function flattenStoredCategories(stored: Record<string, any>): Record<string, string> {
  const r: Record<string, string> = {};
  // New structured format: { projectCategories: {...}, toolCategories: {...}, toolStatuses: {...} }
  if (stored.projectCategories || stored.toolCategories || stored.toolStatuses) {
    for (const [k, v] of Object.entries(stored.projectCategories || {})) {
      if (typeof v === 'string') r[`projectCategories.${k}`] = v;
    }
    for (const [k, v] of Object.entries(stored.toolCategories || {})) {
      if (typeof v === 'string') r[`toolCategories.${k}`] = v;
    }
    for (const [k, v] of Object.entries(stored.toolStatuses || {})) {
      if (typeof v === 'string') r[`toolStatuses.${k}`] = v;
    }
  } else {
    // Backward compat: old flat format — treat everything as projectCategories
    for (const [k, v] of Object.entries(stored)) {
      if (typeof v === 'string') r[`projectCategories.${k}`] = v;
    }
  }
  return r;
}

/** The site's own translation of each "See it work" text whose English is unchanged: [field key, text]. */
function ownDemoTranslations(tools: any[], lang: Lang): [string, string][] {
  const rows: [string, string][] = [];
  for (const x of tools) {
    const en = demoDefaults(x.slug, 'en'), own = demoDefaults(x.slug, lang);
    if (!en.demo.length) continue;
    const add = (key: string, now: string, was: string, value?: string) => {
      if (now === was && value) rows.push([`${x.id}.cardNotes.${key}`, value]);
    };
    add('demoTitle', x.cardNotes?.demoTitle, en.demoTitle, own.demoTitle);
    en.demo.forEach((d, i) => (['title', 'text'] as const).forEach(f =>
      add(`demo.${i}.${f}`, x.cardNotes?.demo?.[i]?.[f], d[f], own.demo[i]?.[f])));
  }
  return rows;
}

// ─── Main component ────────────────────────────────────────────────────────
export function TranslationTab() {
  const [lang,        setLang]        = useState<Lang>('fr');
  // Admin → Page Text links here with a hint ("pages:<page id>") so the
  // right section and page open.
  const [openHint] = useState(() => {
    try {
      const hint = sessionStorage.getItem('translations_open') || '';
      sessionStorage.removeItem('translations_open');
      return hint;
    } catch { return ''; }
  });
  const hintPage = openHint.startsWith('pages:') ? openHint.slice(6) as PageId : null;
  const [contentType, setContentType] = useState<ContentType>(() => (hintPage ? 'pages' : 'home'));
  const [sourceData,  setSourceData]  = useState<any>(null);
  const [flatTrans,   setFlatTrans]   = useState<Record<string, string>>({});
  const [loading,     setLoading]     = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSaving,    setIsSaving]    = useState(false);
  const [status,      setStatus]      = useState<{ type: 'success' | 'error' | 'loading' | null; msg: string }>({ type: null, msg: '' });
  const [collapsed,   setCollapsed]   = useState<Record<string, boolean>>({});
  const [paidTier,    setPaidTier]    = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/settings`, { headers: { Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': localStorage.getItem('admin_token') || '' } })
      .then(r => r.json()).then(s => setPaidTier(s?.data?.geminiPaidTier === true)).catch(() => {});
  }, []);

  const token = localStorage.getItem('admin_token') || '';
  const authHeaders = {
    Authorization: `Bearer ${publicAnonKey}`,
    'X-Admin-Token': token,
    'Content-Type': 'application/json',
  };

  // ── Load source + existing translations ───────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    setSourceData(null);   // ← reset stale data immediately so useMemo doesn't mix content types
    setStatus({ type: null, msg: '' });
    if (contentType === 'pages') { setLoading(false); return; } // has its own editor
    try {
      // 1. Fetch English source
      let srcRes: Response;
      if (contentType === 'home') {
        srcRes = await fetch(`${API_BASE}/home-content`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      } else if (contentType === 'projects') {
        srcRes = await fetch(`${API_BASE}/projects?all=1`, { headers: adminHeaders() });
      } else if (contentType === 'tools') {
        srcRes = await fetch(`${API_BASE}/tools`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      } else if (contentType === 'categories' || contentType === 'legal') {
        srcRes = await fetch(`${API_BASE}/settings`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      } else {
        srcRes = await fetch(`${API_BASE}/team`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      }
      const srcJson = await srcRes.json();
      // Ensure arrays are always arrays, not null/undefined/objects
      let src: any;
      if (contentType === 'home') {
        src = srcJson.success ? srcJson.data : {};
      } else if (contentType === 'categories') {
        // Extract categories from settings
        const settingsData = srcJson.success ? srcJson.data : {};
        src = {
          projectCategories: settingsData.projectCategories || [],
          toolCategories: settingsData.toolCategories || [],
          // toolStatuses is [{label, color}] — extract just the labels
          toolStatuses: (settingsData.toolStatuses || []).map((s: any) => (typeof s === 'string' ? s : s.label)).filter(Boolean),
        };
      } else if (contentType === 'legal') {
        // Extract the 4 legal HTML fields from settings
        const settingsData = srcJson.success ? srcJson.data : {};
        src = {
          termsContent:      settingsData.termsContent      || '',
          privacyContent:    settingsData.privacyContent    || '',
          refundsContent:    settingsData.refundsContent    || '',
          disclaimerContent: settingsData.disclaimerContent || '',
        };
      } else {
        // For projects, tools, team - ensure it's always an array
        const rawData = srcJson.success ? srcJson.data : null;
        src = Array.isArray(rawData) ? rawData : [];
      }
      // "See it work": list every text of the demo, also the ones never changed in the admin.
      if (contentType === 'tools') {
        src = src.map((x: any) => demoDefaults(x.slug, 'en').demo.length
          ? { ...x, cardNotes: { ...(x.cardNotes ?? {}), ...demoTexts(x.slug, 'en', x.cardNotes) } } : x);
      }
      setSourceData(src);

      // 2. Fetch stored translations
      const transRes  = await fetch(`${API_BASE}/translations/${lang}/${contentType}`, { headers: adminHeaders() });
      const transJson = await transRes.json();
      const stored    = (transJson.success && transJson.data) ? transJson.data : {};

      // 3. Flatten stored into flat state
      let flat: Record<string, string>;
      if (contentType === 'home') {
        flat = flattenStoredHome(stored);
      } else if (contentType === 'categories') {
        flat = flattenStoredCategories(stored);
      } else if (contentType === 'legal') {
        // Legal: stored IS the flat map already { termsContent, privacyContent, ... }
        flat = {
          termsContent:      typeof stored.termsContent      === 'string' ? stored.termsContent      : '',
          privacyContent:    typeof stored.privacyContent    === 'string' ? stored.privacyContent    : '',
          refundsContent:    typeof stored.refundsContent    === 'string' ? stored.refundsContent    : '',
          disclaimerContent: typeof stored.disclaimerContent === 'string' ? stored.disclaimerContent : '',
        };
      } else {
        flat = flattenStoredItems(stored);
        // The site's own translation shows as long as the English text is unchanged.
        if (contentType === 'tools') for (const [k, own] of ownDemoTranslations(src, lang)) {
          if (!flat[k]?.trim()) flat[k] = own;
        }
      }
      setFlatTrans(flat);
    } catch (err) {
      console.error('[TranslationTab] loadData error:', err);
      setStatus({ type: 'error', msg: `Failed to load data: ${String(err)}` });
    }
    setLoading(false);
  }, [lang, contentType]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Flat field list (memoised) ────────────────────────────────────────────
  const fields = useMemo<FlatField[]>(() => {
    if (!sourceData) return [];
    if (contentType === 'home')       return flattenHome(sourceData);
    if (contentType === 'categories') return flattenCategories(sourceData);
    if (contentType === 'legal')      return []; // legal uses bespoke UI
    // Ensure sourceData is an array before passing to flattenItems
    const itemsArray = Array.isArray(sourceData) ? sourceData : [];
    
    if (contentType === 'projects') return flattenItems(itemsArray, PROJECT_FIELDS, 'id', 'title');
    if (contentType === 'tools')    return flattenItems(itemsArray, TOOL_FIELDS,    'id', 'name');
    return flattenItems(itemsArray, TEAM_FIELDS, 'id', 'name');
  }, [sourceData, contentType]);

  // ── Coverage ───────────────────────────────────────────────────────────────
  const { translated, total } = useMemo(() => {
    if (contentType === 'legal') {
      const keys = LEGAL_PAGES.map(p => p.key);
      const total      = keys.length;
      const translated = keys.filter(k => flatTrans[k]?.trim()).length;
      return { translated, total };
    }
    const total      = fields.length;
    const translated = fields.filter(f => flatTrans[f.key]?.trim()).length;
    return { translated, total };
  }, [fields, flatTrans, contentType]);

  const coveragePct = total ? Math.round((translated / total) * 100) : 0;

  // ── Group fields by section ────────────────────────────────────────────────
  const grouped = useMemo(() => {
    const map: Record<string, FlatField[]> = {};
    for (const f of fields) {
      if (!map[f.section]) map[f.section] = [];
      map[f.section].push(f);
    }
    return map;
  }, [fields]);

  // ── Auto-translate ─────────────────────────────────────────────────────────
  const handleTranslate = async (missingOnly: boolean) => {
    const toTranslate: Record<string, string> = {};
    for (const f of fields) {
      if (!f.enValue.trim()) continue;
      if (missingOnly && flatTrans[f.key]?.trim()) continue;
      toTranslate[f.key] = f.enValue;
    }
    if (Object.keys(toTranslate).length === 0) {
      setStatus({ type: 'success', msg: 'Nothing to translate — all fields are already done.' });
      return;
    }
    
    setIsTranslating(true);
    setStatus({ type: null, msg: '' });
    
    try {
      // Batches are sized by text length, not just field count: long project
      // fields (goal / approach / outcome) made 40-field batches take longer
      // than the server's 55 s limit. A batch that still times out is split
      // in half and retried; each finished batch is applied right away so
      // nothing is lost if a later one fails.
      const entries = Object.entries(toTranslate);
      const MAX_FIELDS = 12;
      const MAX_CHARS  = 3500;
      // Free key: one request at a time, 4 s apart (15 requests / minute).
      // Paid key (Admin → Settings → Key plan): 4 at once, no waiting.
      const DELAY_MS    = paidTier ? 0 : 4000;
      const CONCURRENCY = paidTier ? 4 : 1;
      const batches: Array<Array<[string, string]>> = [];
      let cur: Array<[string, string]> = [];
      let curChars = 0;
      for (const e of entries) {
        if (cur.length && (cur.length >= MAX_FIELDS || curChars + e[1].length > MAX_CHARS)) {
          batches.push(cur); cur = []; curChars = 0;
        }
        cur.push(e); curChars += e[1].length;
      }
      if (cur.length) batches.push(cur);

      let doneCount = 0;
      let requests = 0;
      const failed: string[] = [];
      const isQuota = (msg = '') => /429|quota|rate limit|RESOURCE_EXHAUSTED/i.test(msg);

      const callTranslate = async (batch: Array<[string, string]>) => {
        if (requests++ > 0 && DELAY_MS) await new Promise(r => setTimeout(r, DELAY_MS));
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 70_000);
        try {
          const res = await fetch(`${API_BASE}/admin/translate`, {
            method: 'POST', headers: authHeaders, signal: ctrl.signal,
            body: JSON.stringify({ lang, langName: LANG_CONFIG[lang].name, fields: Object.fromEntries(batch) }),
          });
          const json = await res.json().catch(() => ({ success: false, error: `HTTP ${res.status}` }));
          if (!json.success) throw new Error(json.error || 'Translation failed');
          return json.data as Record<string, string>;
        } catch (e: any) {
          throw new Error(e?.name === 'AbortError' ? 'Request timeout' : (e?.message || String(e)));
        } finally { clearTimeout(t); }
      };

      // Translate a batch; on timeout / bad response split it and retry.
      const runBatch = async (batch: Array<[string, string]>): Promise<void> => {
        try {
          const data = await callTranslate(batch);
          const got: Record<string, string> = {};
          for (const [k] of batch) if (typeof data?.[k] === 'string' && data[k].trim()) got[k] = data[k];
          setFlatTrans(prev => ({ ...prev, ...got }));
          doneCount += Object.keys(got).length;
          for (const [k] of batch) if (!got[k]) failed.push(k);
        } catch (err: any) {
          if (isQuota(err.message)) throw err;
          if (batch.length > 1) {
            const mid = Math.ceil(batch.length / 2);
            await runBatch(batch.slice(0, mid));
            await runBatch(batch.slice(mid));
          } else {
            failed.push(batch[0][0]);
          }
        }
        setStatus({ type: 'loading', msg: `🔄 Translating… ${doneCount}/${entries.length} fields done` });
      };

      setStatus({ type: 'loading', msg: `🔄 Translating… 0/${entries.length} fields (${batches.length} batches${paidTier ? ', paid key — fast mode' : ''})` });
      try {
        let next = 0;
        let quotaErr: any = null;
        const worker = async () => {
          while (!quotaErr && next < batches.length) {
            const b = batches[next++];
            try { await runBatch(b); } catch (e) { quotaErr = e; }
          }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, batches.length) }, worker));
        if (quotaErr) throw quotaErr;
      } catch (err: any) {
        throw new Error(
          `⚠️ Gemini quota reached after ${doneCount}/${entries.length} fields.\n` +
          (paidTier ? `If your key is actually on the free plan, set Admin → Settings → Key plan to Free.\n` : '') +
          `The translated fields are kept — click "Save Translations" now, wait a minute, then click "Translate Missing" to continue.` +
          (/day|daily/i.test(err.message) ? `\nIf it is the daily limit, it resets at midnight Pacific Time.` : ''),
        );
      }

      if (failed.length) {
        setStatus({ type: 'error', msg: `Translated ${doneCount}/${entries.length} fields. ${failed.length} could not be translated — click "Save Translations", then "Translate Missing" to retry them.` });
      } else {
        setStatus({ type: 'success', msg: `✓ ${doneCount} fields translated. Review them, then click "Save Translations".` });
      }
    } catch (err) {
      console.error('[Translation] Error:', err);
      setStatus({ type: 'error', msg: `${String(err)}` });
    }
    
    setIsTranslating(false);
  };

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setIsSaving(true);
    setStatus({ type: null, msg: '' });
    try {
      let body: any;
      if (contentType === 'home') {
        body = unflattenHome(flatTrans, sourceData);
      } else if (contentType === 'categories') {
        body = unflattenCategories(flatTrans);
      } else if (contentType === 'legal') {
        // Legal: save flat HTML strings directly
        body = {
          termsContent:      flatTrans.termsContent      || '',
          privacyContent:    flatTrans.privacyContent    || '',
          refundsContent:    flatTrans.refundsContent    || '',
          disclaimerContent: flatTrans.disclaimerContent || '',
        };
      } else {
        const flat = { ...flatTrans };
        // Demo texts that are still the site's own ones are not saved.
        if (contentType === 'tools') for (const [k, own] of ownDemoTranslations(sourceData ?? [], lang)) {
          if (flat[k]?.trim() === own) delete flat[k];
        }
        body = unflattenItems(flat);
      }
      const res  = await fetch(`${API_BASE}/translations/${lang}/${contentType}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Save failed');
      bustTranslationCache(lang, contentType);
      setStatus({ type: 'success', msg: `✓ ${LANG_CONFIG[lang].name} ${contentType} translations saved.` });
    } catch (err) {
      setStatus({ type: 'error', msg: `Save error: ${String(err)}` });
    }
    setIsSaving(false);
  };

  // ── Translate a single legal page with HTML-aware endpoint ─────────────────
  const [legalTranslating, setLegalTranslating] = useState<Record<string, boolean>>({});
  const [legalPreview,     setLegalPreview]     = useState<Record<string, boolean>>({});
  const [legalError,       setLegalError]       = useState<Record<string, string>>({});

  const handleTranslateLegalPage = async (pageKey: string) => {
    if (!sourceData?.[pageKey]) return;
    setLegalTranslating(prev => ({ ...prev, [pageKey]: true }));
    setLegalError(prev => ({ ...prev, [pageKey]: '' }));
    try {
      const pageDef = LEGAL_PAGES.find(p => p.key === pageKey);
      const res = await fetch(`${API_BASE}/admin/translate-legal-html`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          lang,
          langName: LANG_CONFIG[lang].name,
          page: pageDef?.label || pageKey,
          htmlContent: sourceData[pageKey],
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Translation failed');
      setFlatTrans(prev => ({ ...prev, [pageKey]: json.data.translatedHtml }));
      setLegalPreview(prev => ({ ...prev, [pageKey]: true }));
    } catch (err) {
      setLegalError(prev => ({ ...prev, [pageKey]: String(err) }));
    }
    setLegalTranslating(prev => ({ ...prev, [pageKey]: false }));
  };

  const toggleSection = (s: string) =>
    setCollapsed(prev => ({ ...prev, [s]: !prev[s] }));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Header */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
            <Languages className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Content Translations</h2>
            <p className="text-gray-400 text-sm">AI-powered. Admin UI stays English — only public-facing content is translated.</p>
          </div>
        </div>

        {/* Language selector */}
        <div className="flex flex-wrap gap-4 mb-5">
          <div className="flex items-center gap-2">
            <span className="text-gray-400 text-sm font-medium w-20">Language:</span>
            <div className="flex gap-2">
              {Object.entries(LANG_CONFIG).map(([code, cfg]) => (
                <button
                  key={code}
                  onClick={() => setLang(code as Lang)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-semibold border transition-all ${
                    lang === code
                      ? 'bg-purple-600 border-purple-500 text-white'
                      : 'bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {cfg.flag} {cfg.label} — {cfg.name}
                </button>
              ))}
            </div>
          </div>

          {/* Content type */}
          <div className="flex items-center gap-2">
            <span className="text-gray-400 text-sm font-medium w-20">Content:</span>
            <div className="flex gap-1.5">
              {CONTENT_TYPES.map(ct => (
                <button
                  key={ct.key}
                  onClick={() => setContentType(ct.key)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${
                    contentType === ct.key
                      ? 'bg-blue-600/40 border-blue-500/60 text-blue-200'
                      : 'bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {ct.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Coverage + actions row */}
        {contentType !== 'pages' && (
        <div className="flex flex-wrap items-center gap-4">
          {/* Coverage bar */}
          <div className="flex-1 min-w-40">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Coverage</span>
              <span className={coveragePct === 100 ? 'text-green-400' : coveragePct >= 60 ? 'text-yellow-400' : 'text-red-400'}>
                {translated} / {total} fields ({coveragePct}%)
              </span>
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  coveragePct === 100 ? 'bg-green-500' : coveragePct >= 60 ? 'bg-yellow-500' : 'bg-purple-500'
                }`}
                style={{ width: `${coveragePct}%` }}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={() => handleTranslate(true)}
              disabled={isTranslating || loading}
              className="bg-purple-600/20 border border-purple-500/40 hover:bg-purple-600/30 text-purple-200 text-sm"
              variant="outline"
            >
              {isTranslating ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1.5" />}
              Translate Missing
            </Button>
            <Button
              onClick={() => handleTranslate(false)}
              disabled={isTranslating || loading}
              className="bg-violet-600/20 border border-violet-500/40 hover:bg-violet-600/30 text-violet-200 text-sm"
              variant="outline"
            >
              {isTranslating ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
              Translate All
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving || loading}
              className="bg-green-600/20 border border-green-500/40 hover:bg-green-600/30 text-green-200 text-sm"
              variant="outline"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Save Translations
            </Button>
          </div>
        </div>

        )}

        {/* Status message */}
        {status.msg && (
          <div className={`mt-4 flex items-start gap-2 px-4 py-2.5 rounded-lg text-sm ${
            status.type === 'success'
              ? 'bg-green-500/10 border border-green-500/20 text-green-300'
              : status.type === 'error'
              ? 'bg-red-500/10 border border-red-500/20 text-red-300'
              : 'bg-blue-500/10 border border-blue-500/20 text-blue-300'
          }`}>
            {status.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            ) : status.type === 'error' ? (
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            ) : (
              <Loader2 className="w-4 h-4 flex-shrink-0 mt-0.5 animate-spin" />
            )}
            <div className="whitespace-pre-line">{status.msg}</div>
          </div>
        )}
      </GlassCard>

      {/* Translation table / Legal editor */}
      {loading ? (
        <GlassCard className="p-12 text-center text-gray-400">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-3 text-purple-400" />
          Loading content...
        </GlassCard>
      ) : contentType === 'pages' ? (
        <PageTextTranslations lang={lang} initialPage={hintPage && PAGES[hintPage] ? hintPage : 'workWithUs'} />
      ) : contentType === 'legal' ? (

        /* ── LEGAL PAGES bespoke HTML editor ─────────────────────────────── */
        <div className="space-y-4">
          {LEGAL_PAGES.map(page => {
            const sourceHtml  = sourceData?.[page.key] || '';
            const transHtml   = flatTrans[page.key]    || '';
            const isTranslating = !!legalTranslating[page.key];
            const showPreview   = !!legalPreview[page.key];
            const err           = legalError[page.key] || '';
            const hasTrans      = !!transHtml.trim();

            const accentColors: Record<string, { border: string; icon: string; badge: string; btn: string }> = {
              purple: { border: 'border-purple-500/20', icon: 'text-purple-400', badge: 'bg-purple-500/20 text-purple-300', btn: 'bg-purple-600/20 border-purple-500/40 hover:bg-purple-600/30 text-purple-200' },
              green:  { border: 'border-green-500/20',  icon: 'text-green-400',  badge: 'bg-green-500/20 text-green-300',   btn: 'bg-green-600/20 border-green-500/40 hover:bg-green-600/30 text-green-200'   },
              blue:   { border: 'border-blue-500/20',   icon: 'text-blue-400',   badge: 'bg-blue-500/20 text-blue-300',     btn: 'bg-blue-600/20 border-blue-500/40 hover:bg-blue-600/30 text-blue-200'     },
              amber:  { border: 'border-amber-500/20',  icon: 'text-amber-400',  badge: 'bg-amber-500/20 text-amber-300',   btn: 'bg-amber-600/20 border-amber-500/40 hover:bg-amber-600/30 text-amber-200'  },
            };
            const ac = accentColors[page.accent];

            return (
              <GlassCard key={page.key} className={`overflow-hidden border ${ac.border}`}>
                {/* Header row */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <span className={ac.icon}>{page.icon}</span>
                    <span className="text-white font-semibold text-sm">{page.label}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${hasTrans ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white/30'}`}>
                      {hasTrans ? '✓ Translated' : 'Not translated'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Preview toggle */}
                    <button
                      onClick={() => setLegalPreview(prev => ({ ...prev, [page.key]: !showPreview }))}
                      disabled={!hasTrans}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-all disabled:opacity-30 ${
                        showPreview
                          ? 'bg-white/10 border-white/20 text-white'
                          : 'bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showPreview ? 'HTML' : 'Preview'}
                    </button>
                    {/* AI Translate button */}
                    <Button
                      onClick={() => handleTranslateLegalPage(page.key)}
                      disabled={isTranslating || !sourceHtml}
                      className={`text-xs border ${ac.btn}`}
                      variant="outline"
                    >
                      {isTranslating
                        ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />Translating…</>
                        : <><Sparkles className="w-3.5 h-3.5 mr-1.5" />{hasTrans ? 'Re-translate with AI' : 'Translate with AI'}</>
                      }
                    </Button>
                  </div>
                </div>

                {/* English source preview (collapsed) */}
                {sourceHtml && (
                  <div className="px-5 py-3 border-b border-white/5 bg-white/2">
                    <p className="text-xs text-white/30 uppercase tracking-wider mb-1.5 font-medium">🇬🇧 English source (first 300 chars)</p>
                    <p className="text-white/40 text-xs leading-relaxed line-clamp-2 font-mono">
                      {sourceHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)}…
                    </p>
                  </div>
                )}

                {/* Error */}
                {err && (
                  <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs">
                    <AlertCircle className="inline w-3.5 h-3.5 mr-1.5" />{err}
                  </div>
                )}

                {/* Translation area */}
                <div className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-white/40 font-medium uppercase tracking-wider">
                      {LANG_CONFIG[lang].flag} {LANG_CONFIG[lang].name} translation
                    </p>
                  </div>
                  {showPreview ? (
                    /* Rendered HTML preview */
                    <div
                      className="min-h-32 rounded-xl border border-white/10 bg-white/3 p-5
                        [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-white
                        [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-white/90 [&_h3]:mt-4 [&_h3]:mb-2
                        [&_p]:text-white/70 [&_p]:leading-relaxed [&_p]:mb-3 [&_p]:text-sm
                        [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ul]:text-white/70 [&_ul]:text-sm
                        [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_ol]:text-white/70 [&_ol]:text-sm
                        [&_li]:mb-1 [&_li]:text-white/70 [&_li]:text-sm
                        [&_strong]:text-white [&_strong]:font-semibold"
                      dangerouslySetInnerHTML={{ __html: transHtml }}
                    />
                  ) : (
                    /* Raw HTML textarea */
                    <textarea
                      value={transHtml}
                      onChange={e => setFlatTrans(prev => ({ ...prev, [page.key]: e.target.value }))}
                      rows={10}
                      placeholder={`Paste or AI-translate ${LANG_CONFIG[lang].name} HTML here…`}
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-y font-mono leading-relaxed"
                    />
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>

      ) : fields.length === 0 ? (
        <GlassCard className="p-12 text-center text-gray-400">
          No translatable content found. Add some {contentType} first.
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {/* Column headers */}
          <div className="hidden md:grid grid-cols-[1fr_1fr_1fr] gap-3 px-4 text-xs text-gray-500 font-medium uppercase tracking-wider">
            <span>Field</span>
            <span>🇬🇧 English (source)</span>
            <span>{LANG_CONFIG[lang].flag} {LANG_CONFIG[lang].name}</span>
          </div>

          {Object.entries(grouped).map(([section, sectionFields]) => {
            const sectionTranslated = sectionFields.filter(f => flatTrans[f.key]?.trim()).length;
            const isOpen = !collapsed[section];
            return (
              <GlassCard key={section} className="overflow-hidden">
                {/* Section header */}
                <button
                  onClick={() => toggleSection(section)}
                  className="w-full flex items-center justify-between px-5 py-3 border-b border-white/5 hover:bg-white/3 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? <ChevronDown className="w-4 h-4 text-white/40" /> : <ChevronRight className="w-4 h-4 text-white/40" />}
                    <span className="text-white font-semibold text-sm">{section}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      sectionTranslated === sectionFields.length
                        ? 'bg-green-500/20 text-green-400'
                        : sectionTranslated > 0
                          ? 'bg-yellow-500/20 text-yellow-400'
                          : 'bg-white/10 text-white/30'
                    }`}>
                      {sectionTranslated}/{sectionFields.length}
                    </span>
                  </div>
                  <Globe className="w-3.5 h-3.5 text-white/20" />
                </button>

                {/* Rows */}
                {isOpen && sectionFields.map((field, idx) => {
                  const hasTranslation = !!flatTrans[field.key]?.trim();
                  return (
                    <div
                      key={field.key}
                      className={`grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr] gap-0 ${idx < sectionFields.length - 1 ? 'border-b border-white/5' : ''}`}
                    >
                      {/* Field label */}
                      <div className="px-4 md:px-5 pt-3 pb-1 md:pb-3 flex items-start gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${hasTranslation ? 'bg-green-400' : 'bg-white/15'}`} />
                        <span className="text-white/70 text-sm">{field.label}</span>
                      </div>

                      {/* English source */}
                      <div className="px-4 py-1 md:py-3 md:border-l border-white/5">
                        <p className="text-white/40 text-sm leading-relaxed line-clamp-3">
                          {field.enValue || <span className="italic text-white/20">empty</span>}
                        </p>
                      </div>

                      {/* Translation input */}
                      <div className="px-4 pt-1 pb-3 md:py-2 md:border-l border-white/5">
                        {field.multiline ? (
                          <textarea
                            value={flatTrans[field.key] ?? ''}
                            onChange={e => setFlatTrans(prev => ({ ...prev, [field.key]: e.target.value }))}
                            rows={3}
                            placeholder={`${LANG_CONFIG[lang].name} translation...`}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={flatTrans[field.key] ?? ''}
                            onChange={e => setFlatTrans(prev => ({ ...prev, [field.key]: e.target.value }))}
                            placeholder={`${LANG_CONFIG[lang].name} translation...`}
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}