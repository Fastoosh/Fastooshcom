import { useState, useEffect, useCallback, useRef } from 'react';
import { GlassCard } from '../shared/GlassCard';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  Download, Users, MessageSquare, Wrench, FolderOpen, TrendingUp,
  RefreshCw, Mail, Bell, BellDot, Eye, EyeOff, Trash2,
  CheckCheck, ChevronDown, ChevronUp, BarChart2, LayoutDashboard,
  Inbox, Calendar, Tag, Clock, ArrowUpRight, Activity,
  Sparkles, Circle, CheckCircle2, ExternalLink, DollarSign, ShoppingCart,
  BadgeDollarSign, Briefcase, TrendingDown, Play, Globe,
  Zap, StickyNote, Package,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { LeadJourney, LeadSourceBadge } from './LeadJourney';
import type { Attribution } from '../../utils/attribution';
import { GumroadRevenuePanel } from './GumroadRevenuePanel';
import { INBOX_FILTER_KEY, type InboxFilter, type Message, type ToolRequest } from './InboxTab';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;
/** localStorage: when this browser last opened the dashboard. */
const DASH_SEEN_KEY = 'fastoosh_admin_dashboard_seen';

function getAuthHeaders() {
  const token = localStorage.getItem('admin_token');
  return {
    'Authorization': `Bearer ${publicAnonKey}`,
    'X-Admin-Token': token || '',
  };
}

// ── Types ──────────────────────────────────────────────────────────────────────

interface DashboardStats {
  totalLeads: number;
  freeDownloads: number;
  signups: number;
  totalTools: number;
  totalProjects: number;
  totalMessages: number;
  unreadMessages: number;
  newLeads30d: number;
  // Revenue
  totalRevenue: number;
  revenue30d: number;
  revenue7d: number;
  totalSales: number;
  totalRefunded: number;
  refundCount: number;
}

interface SeriesPoint {
  date: string;
  downloads: number;
  signups: number;
  messages: number;
  revenue: number;
  sales: number;
}

interface TopTool {
  name: string;
  category: string;
  slug: string;
  count: number;
}

interface DownloadsByTool {
  name: string;
  count: number;
}

interface LeadSource {
  name: string;
  value: number;
}

interface ActivityItem {
  email: string;
  displayName?: string;
  toolName?: string;
  toolSlug?: string;
  productName?: string;
  variantName?: string;
  amount?: number;
  currency?: string;
  activityType: 'download' | 'signup' | 'purchase';
  downloadedAt?: string;
  createdAt?: string;
}

interface RevenueItem {
  name: string;
  revenue: number;
  sales: number;
}

interface Purchase {
  id: string;
  /** What stays after refunds. */
  amount: number;
  /** What was paid, and what went back (missing until the server is updated). */
  price?: string;
  refunded?: string;
  currency: string;
  status: string;
  product_name: string;
  variant_name: string;
  purchased_at: string;
  lemon_squeezy_order_id: string;
}

interface Visitors {
  today: number; yesterday: number;
  d7: number; prev7: number;
  d30: number; prev30: number;
}

interface SinceLast {
  since: string;
  visitors: number | null;
  sources: { name: string; count: number }[];
  downloads: number;
  signups: number;
  enquiries: number;
  support: number;
  toolRequests: number;
  sales: number;
  revenue: number;
}

interface DashboardData {
  stats: DashboardStats;
  series: SeriesPoint[];
  /** Last 24 hours, one point per hour (only from servers with this field). */
  hourly?: SeriesPoint[];
  // The fields below come from the updated server; older servers leave them out.
  visitors?: Visitors | null;
  topSources?: { name: string; count: number }[];
  countries?: CountryRow[];
  topProjects?: { title: string; visits: number }[] | null;
  downloadEvents?: { name: string; at: string }[];
  sinceLast?: SinceLast | null;
  topTools: TopTool[];
  downloadsByTool: DownloadsByTool[];
  leadSources: LeadSource[];
  revenueByProduct: RevenueItem[];
  revenueByTier: RevenueItem[];
  recentMessages: Message[];
  recentPurchases: Purchase[];
  activity: ActivityItem[];
}

interface CountryRow { code: string; sessions: number; converted: number; }

// ── Country helpers ─────────────────────────────────────────────────────────────
function countryFlag(code: string): string {
  if (!code || code === 'Unknown' || code.length !== 2) return '🌍';
  const offset = 0x1F1E6 - 65;
  try { return String.fromCodePoint(code.charCodeAt(0) + offset, code.charCodeAt(1) + offset); }
  catch { return '🌍'; }
}
const COUNTRY_NAMES: Record<string, string> = {
  US:'United States', GB:'United Kingdom', FR:'France', DE:'Germany', MA:'Morocco',
  DZ:'Algeria', TN:'Tunisia', SA:'Saudi Arabia', AE:'UAE', EG:'Egypt',
  CA:'Canada', AU:'Australia', BR:'Brazil', IN:'India', JP:'Japan',
  NL:'Netherlands', ES:'Spain', IT:'Italy', PT:'Portugal', SE:'Sweden',
  BE:'Belgium', CH:'Switzerland', PL:'Poland', TR:'Turkey', KR:'South Korea',
  SG:'Singapore', MY:'Malaysia', NG:'Nigeria', ZA:'South Africa', MX:'Mexico',
  LB:'Lebanon', JO:'Jordan', KW:'Kuwait', QA:'Qatar', BH:'Bahrain', OM:'Oman',
  IQ:'Iraq', IR:'Iran', PK:'Pakistan', ID:'Indonesia', PH:'Philippines',
  UA:'Ukraine', RU:'Russia', CN:'China', AR:'Argentina', CO:'Colombia',
};
function countryName(code: string): string {
  if (!code || code === 'Unknown') return 'Unknown';
  return COUNTRY_NAMES[code] ?? code;
}

// ── Colour tokens ──────────────────────────────────────────────────────────────

const NEON_PURPLE = '#a855f7';
const NEON_BLUE   = '#60a5fa';
const NEON_GREEN  = '#34d399';
const NEON_PINK   = '#f472b6';
const NEON_GOLD   = '#f59e0b';
const CHART_COLORS = [NEON_PURPLE, NEON_BLUE, NEON_GREEN, NEON_PINK, '#fbbf24', '#fb7185'];

// ── Tiny helpers ───────────────────────────────────────────────────────────────

function relativeTime(iso: string) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function shortDate(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
}

function fmtUSD(n: number) {
  return n === 0 ? '$0' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Stat Card ──────────────────────────────────────────────────────────────────

interface StatCardProps {
  label:    string;
  value:    number | string;
  icon:     React.ReactNode;
  color:    string;
  sub?:     string;
  pulse?:   boolean;
  onClick?: () => void;
}

function StatCard({ label, value, icon, color, sub, pulse, onClick }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={onClick ? { scale: 1.02 } : {}}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border bg-white/3 backdrop-blur-sm p-5 flex flex-col gap-2 ${
        onClick ? 'cursor-pointer' : ''
      }`}
      style={{ borderColor: `${color}30` }}
    >
      {/* Glow blob */}
      <div
        className="absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-20 pointer-events-none"
        style={{ background: color }}
      />

      <div className="flex items-start justify-between">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: `${color}18`, border: `1px solid ${color}30` }}
        >
          <span style={{ color }}>{icon}</span>
        </div>
        {pulse && (
          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse mt-1" />
        )}
      </div>

      <div>
        <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
        <p className="text-white/50 text-xs font-medium uppercase tracking-wider mt-0.5">{label}</p>
        {sub && <p className="text-white/30 text-xs mt-1">{sub}</p>}
      </div>
    </motion.div>
  );
}

// ── Visitors card ──────────────────────────────────────────────────────────────

/** "+12%" / "-5%" against the period before; "new" when there was nothing before. */
function Change({ now, before }: { now: number; before: number }) {
  if (before === 0 && now === 0) return null;
  if (before === 0) return <span className="text-emerald-400/80">new</span>;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return <span className="text-white/30">same as before</span>;
  return (
    <span className={pct > 0 ? 'text-emerald-400/80' : 'text-red-400/80'}>
      {pct > 0 ? '+' : ''}{pct}% vs before
    </span>
  );
}

function VisitorsCard({ visitors, sources, onClick }: {
  visitors?: Visitors | null;
  sources?: { name: string; count: number }[];
  onClick?: () => void;
}) {
  const color = '#22d3ee';
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br from-cyan-500/10 to-blue-500/5 p-5 ${onClick ? 'cursor-pointer' : ''}`}
      style={{ borderColor: `${color}4d` }}
    >
      <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full blur-3xl opacity-15 bg-cyan-400 pointer-events-none" />
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
          <Eye className="w-5 h-5 text-cyan-400" />
        </div>
        <span className="text-white/25 text-xs">Visits to the site</span>
      </div>
      {!visitors ? (
        <p className="text-white/40 text-sm py-4">Update the server to see visitors here.</p>
      ) : (
        <>
          <p className="text-3xl font-bold text-white tabular-nums">{visitors.d30.toLocaleString('en-US')}</p>
          <p className="text-cyan-300/60 text-xs font-medium uppercase tracking-wider mt-1">
            Visits · last 30 days <span className="normal-case tracking-normal ml-1"><Change now={visitors.d30} before={visitors.prev30} /></span>
          </p>
          <div className="flex gap-6 mt-3 pt-3 border-t border-white/8">
            <div>
              <p className="text-white/70 font-semibold tabular-nums">{visitors.today}</p>
              <p className="text-white/25 text-xs">Today · yesterday {visitors.yesterday}</p>
            </div>
            <div>
              <p className="text-white/70 font-semibold tabular-nums">{visitors.d7}</p>
              <p className="text-white/25 text-xs">Last 7 days · <Change now={visitors.d7} before={visitors.prev7} /></p>
            </div>
          </div>
          {(sources ?? []).length > 0 && (
            <p className="text-white/35 text-xs mt-3 truncate">
              From: {(sources ?? []).map(s => `${s.name} ${s.count}`).join(' · ')}
            </p>
          )}
        </>
      )}
    </motion.div>
  );
}

// ── "Since your last visit" line ───────────────────────────────────────────────

function SinceLastVisit({ info }: { info: SinceLast }) {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const parts: string[] = [];
  if (info.visitors) {
    const from = info.sources.length ? ` (${info.sources.map(s => `${s.name} ${s.count}`).join(', ')})` : '';
    parts.push(n(info.visitors, 'visit', 'visits') + from);
  }
  if (info.enquiries)    parts.push(n(info.enquiries, 'project enquiry', 'project enquiries'));
  if (info.sales)        parts.push(`${n(info.sales, 'sale', 'sales')} (${fmtUSD(info.revenue)})`);
  if (info.downloads)    parts.push(n(info.downloads, 'download', 'downloads'));
  if (info.signups)      parts.push(n(info.signups, 'sign-up', 'sign-ups'));
  if (info.support)      parts.push(n(info.support, 'support message', 'support messages'));
  if (info.toolRequests) parts.push(n(info.toolRequests, 'tool request', 'tool requests'));
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm flex items-start gap-2">
      <Clock className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
      <p>
        <span className="text-white/40">Since your last visit ({relativeTime(info.since)}): </span>
        <span className="text-white/80">{parts.length ? parts.join(' · ') : 'nothing new.'}</span>
      </p>
    </div>
  );
}

// ── Custom tooltip for charts ──────────────────────────────────────────────────

function ChartTooltip({ active, payload, label, formatLabel }: any) {
  if (!active || !payload?.length) return null;
  if (formatLabel) label = formatLabel(label);
  return (
    <div className="rounded-xl border border-white/10 bg-[#1a1025]/95 backdrop-blur px-3 py-2.5 shadow-xl text-xs">
      <p className="text-white/50 mb-1.5">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-2 text-white">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
          <span className="text-white/60 capitalize">{p.name}:</span>
          <span className="font-semibold tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

// ── Activity feed item ─────────────────────────────────────────────────────────

function ActivityRow({ item }: { item: ActivityItem }) {
  const isDownload = item.activityType === 'download';
  const isPurchase = item.activityType === 'purchase';
  const ts = item.downloadedAt || item.createdAt || '';

  let iconEl: React.ReactNode;
  let iconClass: string;
  let primaryText: string;
  let subText: string;

  if (isPurchase) {
    iconEl = <ShoppingCart className="w-3.5 h-3.5" />;
    iconClass = 'bg-amber-500/15 text-amber-400';
    primaryText = item.productName || 'Purchase';
    subText = `${item.variantName || ''} · ${fmtUSD(item.amount ?? 0)}`;
  } else if (isDownload) {
    iconEl = <Download className="w-3.5 h-3.5" />;
    iconClass = 'bg-purple-500/15 text-purple-400';
    primaryText = item.displayName || item.email;
    subText = `Downloaded ${item.toolName || 'a tool'}`;
  } else {
    iconEl = <Users className="w-3.5 h-3.5" />;
    iconClass = 'bg-blue-500/15 text-blue-400';
    primaryText = item.displayName || item.email;
    subText = 'New sign-up';
  }

  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-white/5 last:border-0">
      <div className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${iconClass}`}>
        {iconEl}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white/80 text-sm truncate">{primaryText}</p>
        <p className="text-white/35 text-xs truncate">{subText}</p>
      </div>
      {isPurchase && item.amount ? (
        <span className="text-amber-400 text-xs font-semibold tabular-nums flex-shrink-0">{fmtUSD(item.amount)}</span>
      ) : (
        <span className="text-white/25 text-xs whitespace-nowrap flex-shrink-0">{relativeTime(ts)}</span>
      )}
    </div>
  );
}

export function DashboardTab({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const [data,          setData]          = useState<DashboardData | null>(null);
  const [messages,      setMessages]      = useState<Message[]>([]);
  const [toolRequests,  setToolRequests]  = useState<ToolRequest[]>([]);
  const [countriesData, setCountriesData] = useState<CountryRow[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [view,        setView]        = useState<'overview' | 'analytics' | 'revenue'>('overview');
  const [hasNewMsg,   setHasNewMsg]   = useState(false);
  const [chartRange,  setChartRange]  = useState<1 | 7 | 14 | 30>(30);

  const pollRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  // ── Loaders ────────────────────────────────────────────────────────────────

  const lastFullLoad = useRef(0);
  // Newest message/tool request seen so far; anything newer shows "New message!"
  const newestSeen = useRef<number | null>(null);
  // When the dashboard was last opened (read once per page open, so a refresh
  // keeps the same "since your last visit" line).
  const sinceRef = useRef<string | null>(null);
  if (sinceRef.current === null) {
    try { sinceRef.current = localStorage.getItem(DASH_SEEN_KEY) || ''; } catch { sinceRef.current = ''; }
  }

  const safeJson = async (res: Response, label: string) => {
    try { return await res.json(); }
    catch (e) {
      console.error(`[DashboardTab] JSON parse failed for ${label}:`, e);
      return null;
    }
  };

  const applyInbox = useCallback((msgJson: any, trJson: any) => {
    const msgs: Message[]     = msgJson?.success ? (msgJson.data || []) : [];
    const trs:  ToolRequest[] = trJson?.success  ? (trJson.data  || []) : [];
    if (msgJson?.success) setMessages(msgs);
    else if (msgJson && !msgJson.success) console.error('[DashboardTab] /admin/messages returned error:', msgJson.error);
    if (trJson?.success) setToolRequests(trs);
    if (!msgJson?.success && !trJson?.success) return;
    const newest = Math.max(0,
      ...msgs.map(m => Date.parse(m.createdAt) || 0),
      ...trs.map(r => Date.parse(r.submittedAt) || 0));
    if (newestSeen.current !== null && newest > newestSeen.current) setHasNewMsg(true);
    newestSeen.current = Math.max(newestSeen.current ?? 0, newest);
  }, []);

  /** Everything: stats, charts, visitors. On open, on refresh, and when the
   *  page comes back after 5+ minutes in the background. */
  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const qs = new URLSearchParams({ tz: String(new Date().getTimezoneOffset()) });
      if (sinceRef.current) qs.set('since', sinceRef.current);
      const [dashRes, msgRes, trRes] = await Promise.all([
        fetch(`${API_BASE}/admin/dashboard?${qs}`, { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/admin/messages`,       { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/admin/tool-requests`,  { headers: getAuthHeaders() }),
      ]);
      // Parse each response independently so one bad/non-JSON reply never
      // silences the others (e.g. a gateway HTML error on one endpoint).
      const [dashJson, msgJson, trJson] = await Promise.all([
        safeJson(dashRes, 'dashboard'),
        safeJson(msgRes,  'messages'),
        safeJson(trRes,   'tool-requests'),
      ]);
      if (dashJson?.success) {
        setData(dashJson.data);
        setCountriesData(dashJson.data.countries ?? []);
        lastFullLoad.current = Date.now();
        try { localStorage.setItem(DASH_SEEN_KEY, new Date().toISOString()); } catch { /* private mode */ }
      }
      applyInbox(msgJson, trJson);
    } catch (err) {
      console.error('[DashboardTab] load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [applyInbox]);

  /** Every 30 s: only messages and tool requests (small), for the "New message!" alert. */
  const pollInbox = useCallback(async () => {
    try {
      const [msgRes, trRes] = await Promise.all([
        fetch(`${API_BASE}/admin/messages`,      { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/admin/tool-requests`, { headers: getAuthHeaders() }),
      ]);
      applyInbox(await safeJson(msgRes, 'messages'), await safeJson(trRes, 'tool-requests'));
    } catch { /* next poll will try again */ }
  }, [applyInbox]);

  useEffect(() => {
    loadDashboard();
    pollRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') pollInbox();
    }, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFullLoad.current > 5 * 60000) loadDashboard(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(pollRef.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadDashboard, pollInbox]);

  /** Open the Inbox (a menu item of its own), optionally on one filter. */
  const openInbox = (filter?: InboxFilter) => {
    if (filter) { try { sessionStorage.setItem(INBOX_FILTER_KEY, filter); } catch { /* private mode */ } }
    setHasNewMsg(false);
    onNavigate?.('messages');
  };

  // ── Chart data sliced by range ─────────────────────────────────────────────

  // Deduplicate by date (guards against DST / timezone edge cases that produce duplicate date strings)
  const chartSeries = (() => {
    const raw = chartRange === 1 ? (data?.hourly ?? []) : (data?.series.slice(-chartRange) ?? []);
    const seen = new Set<string>();
    return raw.filter(d => {
      if (seen.has(d.date)) return false;
      seen.add(d.date);
      return true;
    });
  })();

  // ── Helpers ────────────────────────────────────────────────────────────────
  const formatXDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (chartRange === 1) return `${String(d.getHours()).padStart(2, '0')}:00`;
    const [, mm, dd] = dateStr.split('-');
    return `${Number(mm)}/${Number(dd)}`;
  };
  // Tooltip heading: the hour range for 24h, the date otherwise
  const formatTipLabel = (label: string) => {
    if (chartRange !== 1) return label;
    const d = new Date(label);
    const h = (x: Date) => `${String(x.getHours()).padStart(2, '0')}:00`;
    return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${h(d)}–${h(new Date(d.getTime() + 3600000))}`;
  };
  const rangeLabel = chartRange === 1 ? '24h' : `${chartRange}d`;

  // Downloads by tool for the chosen range (older servers: all time)
  const rangeStart = (() => {
    if (chartRange === 1) return Date.now() - 24 * 3600000;
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (chartRange - 1));
    return d.getTime();
  })();
  const toolBars = (() => {
    if (!data?.downloadEvents) return data?.downloadsByTool ?? [];
    const m: Record<string, number> = {};
    for (const e of data.downloadEvents) if (Date.parse(e.at) >= rangeStart) m[e.name] = (m[e.name] || 0) + 1;
    return Object.entries(m).sort(([, a], [, b]) => b - a).slice(0, 6)
      .map(([name, count]) => ({ name: name.length > 14 ? name.substring(0, 14) + '…' : name, count }));
  })();
  const toolBarsLabel = data?.downloadEvents ? rangeLabel : 'All time';
  // Free downloads vs sign-ups in the chosen range
  const leadSplit = [
    { name: 'Free Downloads', value: chartSeries.reduce((s, d) => s + d.downloads, 0) },
    { name: 'Sign-ups',       value: chartSeries.reduce((s, d) => s + d.signups, 0) },
  ];
  // The 24h view needs the updated server (it sends `hourly`)
  const emptyText = (fallback: string) =>
    chartRange === 1 && !data?.hourly ? 'Update the server to see the last 24 hours' : fallback;

  // Combine unread from both msg: and custom_tool_request: entries for a live count
  const unreadCount = messages.filter(m => !m.read).length
                    + toolRequests.filter(r => !r.read).length;

  // ── Loading skeleton ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white/5 animate-pulse" />
      </div>
    );
  }

  const stats = data?.stats;

  // Card numbers
  const DAY_MS = 86400000;
  const nowMs  = Date.now();
  const enquiriesIn = (a: number, b: number) => messages.filter(m => {
    const t = Date.parse(m.createdAt);
    return m.type === 'contact' && t >= a && t < b;
  }).length;
  const enquiries30     = enquiriesIn(nowMs - 30 * DAY_MS, nowMs + 1);
  const enquiriesPrev30 = enquiriesIn(nowMs - 60 * DAY_MS, nowMs - 30 * DAY_MS);
  const downloads30 = (data?.series ?? []).reduce((s, d) => s + d.downloads, 0);
  const signups30   = (data?.series ?? []).reduce((s, d) => s + d.signups, 0);
  const totalInbox  = messages.length + toolRequests.length;

  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center">
            <LayoutDashboard className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Dashboard</h2>
            <p className="text-white/35 text-xs">Real-time overview of Fastoosh performance</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* New message toast */}
          <AnimatePresence>
            {hasNewMsg && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                onClick={() => openInbox('unread')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs font-semibold animate-pulse"
              >
                <BellDot className="w-3.5 h-3.5" />New message!
              </motion.button>
            )}
          </AnimatePresence>

          <button
            onClick={() => { setRefreshing(true); loadDashboard(); }}
            disabled={refreshing}
            className="p-2 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 transition-all disabled:opacity-40"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── Since your last visit ───────────────────────────────────────── */}
      {data?.sinceLast && <SinceLastVisit info={data.sinceLast} />}

      {/* ── KPI Cards ───────────────────────────────────────────────────── */}

      {/* Revenue + visitors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setView('revenue')}
          className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5 cursor-pointer"
        >
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full blur-3xl opacity-15 bg-amber-400 pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-amber-400" />
            </div>
            <span className="text-white/25 text-xs">Tool sales · all time</span>
          </div>
          <p className="text-3xl font-bold text-white tabular-nums">{fmtUSD(stats?.totalRevenue ?? 0)}</p>
          <p className="text-amber-300/60 text-xs font-medium uppercase tracking-wider mt-1">
            Revenue after refunds · {stats?.totalSales ?? 0} sale{(stats?.totalSales ?? 0) !== 1 ? 's' : ''}
          </p>
          <div className="flex gap-6 mt-3 pt-3 border-t border-white/8">
            <div>
              <p className="text-white/70 font-semibold tabular-nums">{fmtUSD(stats?.revenue30d ?? 0)}</p>
              <p className="text-white/25 text-xs">Last 30 days</p>
            </div>
            <div>
              <p className="text-white/70 font-semibold tabular-nums">{fmtUSD(stats?.revenue7d ?? 0)}</p>
              <p className="text-white/25 text-xs">Last 7 days</p>
            </div>
            {(stats?.totalRefunded ?? 0) > 0 && (
              <div>
                <p className="text-red-400/80 font-semibold tabular-nums">-{fmtUSD(stats?.totalRefunded ?? 0)}</p>
                <p className="text-white/25 text-xs">{stats?.refundCount} refund{(stats?.refundCount ?? 0) !== 1 ? 's' : ''}</p>
              </div>
            )}
          </div>
        </motion.div>

        <VisitorsCard
          visitors={data?.visitors}
          sources={data?.topSources}
          onClick={() => onNavigate?.('traffic')}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Project enquiries"
          value={enquiries30}
          icon={<Briefcase className="w-5 h-5" />}
          color={NEON_PURPLE}
          sub={`Last 30 days · ${enquiriesPrev30} the 30 days before`}
          onClick={() => openInbox('contact')}
        />
        <StatCard
          label="Free Downloads"
          value={downloads30}
          icon={<Download className="w-5 h-5" />}
          color={NEON_BLUE}
          sub={`Last 30 days · ${stats?.freeDownloads ?? 0} all time`}
          onClick={() => setView('analytics')}
        />
        <StatCard
          label="Registered Users"
          value={stats?.signups ?? 0}
          icon={<Sparkles className="w-5 h-5" />}
          color={NEON_GREEN}
          sub={`+${signups30} in 30 days`}
          onClick={() => onNavigate?.('leads')}
        />
        <StatCard
          label="Unread messages"
          value={unreadCount}
          icon={unreadCount > 0 ? <BellDot className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
          color={unreadCount > 0 ? '#f472b6' : NEON_PINK}
          sub={`${totalInbox} in total`}
          pulse={unreadCount > 0}
          onClick={() => openInbox(unreadCount > 0 ? 'unread' : undefined)}
        />
      </div>

      {/* ── View Tabs ───────────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/8 w-fit flex-wrap">
        {([
          { id: 'overview',  label: 'Overview',  icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
          { id: 'analytics', label: 'Analytics', icon: <BarChart2 className="w-3.5 h-3.5" /> },
          { id: 'revenue',   label: 'Revenue', icon: <DollarSign className="w-3.5 h-3.5" /> },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all relative ${
              view === tab.id
                ? 'bg-purple-500/20 text-white border border-purple-500/30'
                : 'text-white/40 hover:text-white/70'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ══ OVERVIEW VIEW ════════════════════════════════════════════════ */}
      {view === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Activity feed */}
          <GlassCard className="xl:col-span-2 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-4 h-4 text-purple-400" />
              <h3 className="text-white font-semibold">Recent Activity</h3>
              <span className="text-white/30 text-xs ml-auto">Live feed</span>
            </div>

            {(data?.activity ?? []).length === 0 ? (
              <div className="py-12 text-center">
                <Activity className="w-10 h-10 text-white/10 mx-auto mb-3" />
                <p className="text-white/30 text-sm">No activity yet</p>
                <p className="text-white/20 text-xs mt-1">Downloads and sign-ups will appear here</p>
              </div>
            ) : (
              <div className="space-y-0 max-h-96 overflow-y-auto pr-1 scrollbar-thin">
                {(data?.activity ?? []).map((item, i) => (
                  <ActivityRow key={`${item.email}-${item.activityType}-${item.downloadedAt || item.createdAt || i}`} item={item} />
                ))}
              </div>
            )}
          </GlassCard>

          {/* Right column */}
          <div className="space-y-5">

            {/* Most viewed projects */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <FolderOpen className="w-4 h-4 text-purple-400" />
                <h3 className="text-white font-semibold">Most Viewed Projects</h3>
                <span className="text-white/25 text-xs ml-auto">Last 30 days</span>
              </div>
              {data?.topProjects === undefined ? (
                <p className="text-white/30 text-sm text-center py-4">Update the server to see this</p>
              ) : data.topProjects === null ? (
                <p className="text-white/30 text-sm text-center py-4">Could not load project visits</p>
              ) : data.topProjects.length === 0 ? (
                <p className="text-white/30 text-sm text-center py-4">No project pages opened in the last 30 days</p>
              ) : (
                <div className="space-y-3">
                  {data.topProjects.map((p, i) => {
                    const max = data.topProjects?.[0]?.visits || 1;
                    return (
                      <div key={p.title}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-white/20 text-xs font-mono w-4 flex-shrink-0">#{i + 1}</span>
                            <span className="text-white/80 text-xs truncate">{p.title}</span>
                          </div>
                          <span className="text-white/50 text-xs ml-2 flex-shrink-0 tabular-nums" title="Visits that opened this project">{p.visits}</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/5">
                          <div className="h-1 rounded-full" style={{ width: `${Math.round((p.visits / max) * 100)}%`, background: 'linear-gradient(90deg, #a855f7, #60a5fa)' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>

            {/* Top tools */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                <h3 className="text-white font-semibold">Top Tools</h3>
                <span className="text-white/25 text-xs ml-auto">Downloads · all time</span>
              </div>
              {(data?.topTools ?? []).length === 0 ? (
                <p className="text-white/30 text-sm text-center py-6">No download data yet</p>
              ) : (
                <div className="space-y-3">
                  {(data?.topTools ?? []).slice(0, 5).map((tool, i) => {
                    const max = data?.topTools[0]?.count ?? 1;
                    const pct = Math.round((tool.count / max) * 100);
                    return (
                      <div key={tool.slug || tool.name || i}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-white/20 text-xs font-mono w-4 flex-shrink-0">#{i + 1}</span>
                            <span className="text-white/80 text-xs truncate">{tool.name}</span>
                          </div>
                          <span className="text-white/50 text-xs ml-2 flex-shrink-0 tabular-nums">{tool.count}</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/5">
                          <div
                            className="h-1 rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${CHART_COLORS[i % CHART_COLORS.length]}, ${CHART_COLORS[(i + 1) % CHART_COLORS.length]})`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>

            {/* Countries mini-widget */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-cyan-400" />
                <h3 className="text-white font-semibold">Top Countries</h3>
                <span className="text-white/25 text-xs ml-auto">Last 30 days</span>
              </div>
              {countriesData.length === 0 ? (
                <p className="text-white/30 text-sm text-center py-4">No country data yet</p>
              ) : (
                <div className="space-y-2.5">
                  {(() => {
                    const max = countriesData[0]?.sessions ?? 1;
                    return countriesData.map((c, i) => {
                      const pct = Math.round((c.sessions / max) * 100);
                      return (
                        <div key={c.code}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-white/20 text-xs font-mono w-4 flex-shrink-0">#{i + 1}</span>
                              <span className="text-base leading-none flex-shrink-0">{countryFlag(c.code)}</span>
                              <span className="text-white/75 text-xs truncate">{countryName(c.code)}</span>
                            </div>
                            <span className="text-white/50 text-xs ml-2 flex-shrink-0 tabular-nums">{c.sessions}</span>
                          </div>
                          <div className="h-1 rounded-full bg-white/5">
                            <div
                              className="h-1 rounded-full transition-all duration-500"
                              style={{
                                width: `${pct}%`,
                                background: `linear-gradient(90deg, #22d3ee, #60a5fa)`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </GlassCard>

            {/* Recent messages preview */}
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-pink-400" />
                  <h3 className="text-white font-semibold">Recent Messages</h3>
                </div>
                <button
                  onClick={() => openInbox()}
                  className="text-purple-400 hover:text-purple-300 text-xs flex items-center gap-1 transition-colors"
                >
                  View all <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>

              {(data?.recentMessages ?? []).length === 0 ? (
                <p className="text-white/30 text-sm text-center py-4">No messages yet</p>
              ) : (
                <div className="space-y-3">
                  {(data?.recentMessages ?? []).slice(0, 4).map((msg, i) => (
                    <div
                      key={msg.kvKey || msg.id || i}
                      onClick={() => openInbox()}
                      className={`p-3 rounded-xl border cursor-pointer hover:bg-white/5 transition-colors ${
                        msg.read ? 'border-white/8 bg-white/2' : 'border-purple-500/25 bg-purple-500/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {!msg.read && <Circle className="w-2 h-2 text-purple-400 fill-purple-400 flex-shrink-0" />}
                            <span className="text-white/80 text-xs font-medium truncate">{msg.name}</span>
                          </div>
                          <p className="text-white/35 text-xs truncate mt-0.5">{msg.message}</p>
                        </div>
                        <span className="text-white/20 text-[10px] flex-shrink-0">{relativeTime(msg.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {/* ══ ANALYTICS VIEW ═══════════════════════════════════════════════ */}
      {view === 'analytics' && (
        <div className="space-y-6">

          {/* Downloads + Signups over time */}
          <GlassCard className="p-5">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-400" />
                <h3 className="text-white font-semibold">Downloads & Sign-ups Over Time</h3>
              </div>
              <div className="flex gap-1 p-0.5 rounded-lg bg-white/5 border border-white/8">
                {([1, 7, 14, 30] as const).map(r => (
                  <button
                    key={r}
                    onClick={() => setChartRange(r)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                      chartRange === r ? 'bg-purple-500/25 text-white' : 'text-white/30 hover:text-white/60'
                    }`}
                  >
                    {r === 1 ? '24h' : `${r}d`}
                  </button>
                ))}
              </div>
            </div>

            {chartSeries.every(d => d.downloads === 0 && d.signups === 0) ? (
              <div className="h-52 flex items-center justify-center">
                <div className="text-center">
                  <BarChart2 className="w-10 h-10 text-white/10 mx-auto mb-2" />
                  <p className="text-white/30 text-sm">{emptyText('No data for this period')}</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart id="chart-downloads-signups" data={chartSeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradDownloads" x1="0" y1="0" x2="0" y2="1">
                      <stop key="dl-start" offset="5%"  stopColor={NEON_PURPLE} stopOpacity={0.3} />
                      <stop key="dl-end" offset="95%" stopColor={NEON_PURPLE} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradSignups" x1="0" y1="0" x2="0" y2="1">
                      <stop key="su-start" offset="5%"  stopColor={NEON_BLUE} stopOpacity={0.3} />
                      <stop key="su-end" offset="95%" stopColor={NEON_BLUE} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatXDate}
                    tick={{ fill: '#ffffff30', fontSize: 10 }}
                    axisLine={{ stroke: '#ffffff10' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#ffffff30', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip content={<ChartTooltip formatLabel={formatTipLabel} />} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: '11px', color: '#ffffff50' }}
                  />
                  <Area key="downloads" type="monotone" dataKey="downloads" stroke={NEON_PURPLE} strokeWidth={2} fill="url(#gradDownloads)" name="Downloads" />
                  <Area key="signups"   type="monotone" dataKey="signups"   stroke={NEON_BLUE}   strokeWidth={2} fill="url(#gradSignups)"   name="Sign-ups"  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </GlassCard>

          {/* Row: Bar chart + Pie chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Downloads by tool */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-5">
                <Download className="w-4 h-4 text-blue-400" />
                <h3 className="text-white font-semibold">Downloads by Tool</h3>
                <span className="text-white/25 text-xs ml-auto">{toolBarsLabel}</span>
              </div>

              {toolBars.length === 0 ? (
                <div className="h-52 flex items-center justify-center">
                  <p className="text-white/30 text-sm">No downloads in this period</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart id="chart-downloads-by-tool" data={toolBars} margin={{ top: 5, right: 10, left: -20, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#ffffff40', fontSize: 9 }}
                      axisLine={{ stroke: '#ffffff10' }}
                      tickLine={false}
                      angle={-35}
                      textAnchor="end"
                    />
                    <YAxis
                      tick={{ fill: '#ffffff30', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: '#ffffff05' }} />
                    <Bar dataKey="count" name="Downloads" radius={[5, 5, 0, 0]}>
                      {toolBars.map((_, i) => (
                        <Cell key={`dlt-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </GlassCard>

            {/* Lead sources pie */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-5">
                <Users className="w-4 h-4 text-green-400" />
                <h3 className="text-white font-semibold">Lead Sources</h3>
                <span className="text-white/25 text-xs ml-auto">{rangeLabel}</span>
              </div>

              {leadSplit.every(s => s.value === 0) ? (
                <div className="h-52 flex items-center justify-center">
                  <p className="text-white/30 text-sm">{emptyText('No leads in this period')}</p>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width="60%" height={200}>
                    <PieChart id="chart-lead-sources">
                      <Pie
                        data={leadSplit}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {leadSplit.map((_, i) => (
                          <Cell key={`lead-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="flex-1 space-y-3">
                    {leadSplit.map((src, i) => (
                      <div key={src.name || i} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <div className="min-w-0">
                          <p className="text-white/60 text-xs">{src.name}</p>
                          <p className="text-white font-bold text-lg tabular-nums">{src.value}</p>
                        </div>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-white/8">
                      <p className="text-white/30 text-xs">Total</p>
                      <p className="text-white font-bold text-lg">
                        {leadSplit.reduce((s, l) => s + l.value, 0)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </GlassCard>
          </div>

          {/* Messages over time */}
          <GlassCard className="p-5">
            <div className="flex items-center gap-2 mb-5">
              <MessageSquare className="w-4 h-4 text-pink-400" />
              <h3 className="text-white font-semibold">Incoming Messages Over Time</h3>
            </div>

            {chartSeries.every(d => d.messages === 0) ? (
              <div className="h-40 flex items-center justify-center">
                <p className="text-white/30 text-sm">{emptyText('No messages received in this period')}</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart id="chart-messages" data={chartSeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradMsg" x1="0" y1="0" x2="0" y2="1">
                      <stop key="msg-start" offset="5%"  stopColor={NEON_PINK} stopOpacity={0.3} />
                      <stop key="msg-end" offset="95%" stopColor={NEON_PINK} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis dataKey="date" tickFormatter={formatXDate} tick={{ fill: '#ffffff30', fontSize: 10 }} axisLine={{ stroke: '#ffffff10' }} tickLine={false} />
                  <YAxis tick={{ fill: '#ffffff30', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip formatLabel={formatTipLabel} />} />
                  <Area key="messages" type="monotone" dataKey="messages" stroke={NEON_PINK} strokeWidth={2} fill="url(#gradMsg)" name="Messages" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </GlassCard>

          {/* ── REVENUE SECTION ── */}

          {/* Revenue over time */}
          <GlassCard className="p-5">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-amber-400" />
                <h3 className="text-white font-semibold">Revenue Over Time</h3>
              </div>
              <span className="text-white/25 text-xs">USD · {rangeLabel}</span>
            </div>

            {chartSeries.every(d => d.revenue === 0) ? (
              <div className="h-52 flex items-center justify-center">
                <div className="text-center">
                  <DollarSign className="w-10 h-10 text-white/10 mx-auto mb-2" />
                  <p className="text-white/30 text-sm">{emptyText('No sales recorded yet')}</p>
                  <p className="text-white/20 text-xs mt-1">Revenue appears here after your first sale on Gumroad</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart id="chart-revenue-sales" data={chartSeries} margin={{ top: 5, right: 10, left: 5, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop key="rev-start" offset="5%"  stopColor={NEON_GOLD} stopOpacity={0.35} />
                      <stop key="rev-end" offset="95%" stopColor={NEON_GOLD} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradSalesLine" x1="0" y1="0" x2="0" y2="1">
                      <stop key="sales-start" offset="5%"  stopColor={NEON_GREEN} stopOpacity={0.2} />
                      <stop key="sales-end" offset="95%" stopColor={NEON_GREEN} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis dataKey="date" tickFormatter={formatXDate} tick={{ fill: '#ffffff30', fontSize: 10 }} axisLine={{ stroke: '#ffffff10' }} tickLine={false} />
                  <YAxis key="yaxis-rev" yAxisId="rev" tick={{ fill: '#ffffff30', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v}`} />
                  <YAxis key="yaxis-cnt" yAxisId="cnt" orientation="right" tick={{ fill: '#ffffff20', fontSize: 9 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    content={({ active, payload, label }: any) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-xl border border-white/10 bg-[#1a1025]/95 backdrop-blur px-3 py-2.5 shadow-xl text-xs">
                          <p className="text-white/50 mb-1.5">{formatTipLabel(label)}</p>
                          {payload.map((p: any, i: number) => (
                            <p key={i} className="flex items-center gap-2 text-white">
                              <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
                              <span className="text-white/60">{p.name}:</span>
                              <span className="font-semibold tabular-nums">{p.name === 'Revenue' ? `$${p.value}` : p.value}</span>
                            </p>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', color: '#ffffff50' }} />
                  <Area key="revenue" yAxisId="rev" type="monotone" dataKey="revenue" stroke={NEON_GOLD}  strokeWidth={2.5} fill="url(#gradRevenue)"   name="Revenue" />
                  <Area key="sales"   yAxisId="cnt" type="monotone" dataKey="sales"   stroke={NEON_GREEN} strokeWidth={1.5} fill="url(#gradSalesLine)" name="Sales"   />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </GlassCard>

          {/* Revenue by product + by tier */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Revenue by product */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-5">
                <BadgeDollarSign className="w-4 h-4 text-amber-400" />
                <h3 className="text-white font-semibold">Revenue by Product</h3>
              </div>

              {(data?.revenueByProduct ?? []).length === 0 ? (
                <div className="h-48 flex items-center justify-center">
                  <p className="text-white/30 text-sm">No revenue data yet</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart id="chart-revenue-by-product" data={data?.revenueByProduct ?? []} layout="vertical" margin={{ top: 0, right: 55, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#ffffff30', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v}`} />
                    <YAxis type="category" dataKey="name" width={90} tick={{ fill: '#ffffff50', fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      content={({ active, payload }: any) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload;
                        return (
                          <div className="rounded-xl border border-white/10 bg-[#1a1025]/95 px-3 py-2 text-xs shadow-xl">
                            <p className="text-white font-semibold">{p.name}</p>
                            <p className="text-amber-400">{fmtUSD(p.revenue)}</p>
                            <p className="text-white/40">{p.sales} sale{p.sales !== 1 ? 's' : ''}</p>
                          </div>
                        );
                      }}
                      cursor={{ fill: '#ffffff05' }}
                    />
                    <Bar dataKey="revenue" name="Revenue" radius={[0, 5, 5, 0]}>
                      {(data?.revenueByProduct ?? []).map((_, i) => (
                        <Cell key={`rev-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </GlassCard>

            {/* Revenue by tier */}
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 mb-5">
                <ShoppingCart className="w-4 h-4 text-green-400" />
                <h3 className="text-white font-semibold">Revenue by Tier</h3>
              </div>

              {(data?.revenueByTier ?? []).length === 0 ? (
                <div className="h-48 flex items-center justify-center">
                  <p className="text-white/30 text-sm">No sales yet</p>
                </div>
              ) : (
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width="55%" height={200}>
                    <PieChart id="chart-revenue-by-tier">
                      <Pie data={data?.revenueByTier ?? []} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="revenue">
                        {(data?.revenueByTier ?? []).map((_, i) => (
                          <Cell key={`tier-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }: any) => {
                          if (!active || !payload?.length) return null;
                          const p = payload[0].payload;
                          return (
                            <div className="rounded-xl border border-white/10 bg-[#1a1025]/95 px-3 py-2 text-xs shadow-xl">
                              <p className="text-white font-semibold">{p.name}</p>
                              <p className="text-amber-400">{fmtUSD(p.revenue)}</p>
                              <p className="text-white/40">{p.sales} sale{p.sales !== 1 ? 's' : ''}</p>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-3">
                    {(data?.revenueByTier ?? []).map((tier, i) => (
                      <div key={tier.name || i}>
                        <div className="flex items-center justify-between mb-0.5">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                            <span className="text-white/60 text-xs">{tier.name}</span>
                          </div>
                          <span className="text-white text-xs font-semibold tabular-nums">{fmtUSD(tier.revenue)}</span>
                        </div>
                        <p className="text-white/25 text-[10px] ml-4">{tier.sales} sale{tier.sales !== 1 ? 's' : ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </GlassCard>
          </div>

          {/* Recent purchases table */}
          <GlassCard className="p-5">
            <div className="flex items-center gap-2 mb-5">
              <ShoppingCart className="w-4 h-4 text-amber-400" />
              <h3 className="text-white font-semibold">Recent Sales</h3>
              <span className="ml-auto text-white/25 text-xs">{(data?.recentPurchases ?? []).length} records</span>
            </div>

            {(data?.recentPurchases ?? []).length === 0 ? (
              <div className="py-12 text-center">
                <ShoppingCart className="w-10 h-10 text-white/10 mx-auto mb-3" />
                <p className="text-white/30 text-sm">No purchases recorded yet</p>
                <p className="text-white/20 text-xs mt-1">Sales on Gumroad appear here</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/8">
                      <th className="text-left text-white/30 font-medium pb-3 pr-4">Product</th>
                      <th className="text-left text-white/30 font-medium pb-3 pr-4">Tier</th>
                      <th className="text-right text-white/30 font-medium pb-3 pr-4">Amount</th>
                      <th className="text-left text-white/30 font-medium pb-3 pr-4">Status</th>
                      <th className="text-left text-white/30 font-medium pb-3">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.recentPurchases ?? []).map((p) => (
                      <tr key={p.id || p.lemon_squeezy_order_id} className="border-b border-white/5 last:border-0 hover:bg-white/3 transition-colors">
                        <td className="py-3 pr-4 text-white/80 font-medium max-w-[160px] truncate">{p.product_name || '—'}</td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.variant_name === 'Pro'    ? 'bg-purple-500/20 text-purple-400' :
                            p.variant_name === 'Studio' ? 'bg-amber-500/20 text-amber-400'  :
                            p.variant_name === 'Free'   ? 'bg-cyan-500/20 text-cyan-400'    :
                                                          'bg-white/10 text-white/50'
                          }`}>{p.variant_name || '—'}</span>
                        </td>
                        <td className="py-3 pr-4 text-right text-amber-400 font-bold tabular-nums">
                          {fmtUSD(parseFloat(String(p.price ?? p.amount)) || 0)}
                          {parseFloat(p.refunded ?? '0') > 0 && <div className="text-red-400/80 text-[10px] font-medium">-{fmtUSD(parseFloat(p.refunded!))}</div>}
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === 'active'   ? 'bg-green-500/15 text-green-400' :
                            p.status === 'refunded' || p.status === 'disputed' ? 'bg-red-500/15 text-red-400' :
                            p.status === 'free' ? 'bg-cyan-500/15 text-cyan-400' :
                            p.status === 'partial_refund' ? 'bg-orange-500/15 text-orange-400' :
                                                      'bg-white/10 text-white/40'
                          }`}>{p.status.replace('_', ' ')}</span>
                        </td>
                        <td className="py-3 text-white/30">{shortDate(p.purchased_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>

        </div>
      )}

      {/* ══ REVENUE VIEW (Gumroad) ═══════════════════════════════════════ */}
      {view === 'revenue' && <GumroadRevenuePanel />}


    </div>
  );
}