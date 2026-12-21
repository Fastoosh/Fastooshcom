import { useCallback, useEffect, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  Users, Clock, LogOut, Layers, Mail, Wrench, RefreshCw, Info, Calendar, AlertTriangle,
  BarChart3, FileText, Film, Route, Link2, Globe, Monitor,
} from 'lucide-react';
import { GlassCard } from '../shared/GlassCard';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { BehaviorTab, type VisitRange } from './BehaviorTab';
import { VideoStatsTab } from './VideoStatsTab';
import { UTMBuilder } from './ReferrersTab';
import { downloadCSV } from './adminShared';
import { Download } from 'lucide-react';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

function getAuthHeaders() {
  return {
    Authorization: `Bearer ${publicAnonKey}`,
    'X-Admin-Token': localStorage.getItem('admin_token') || '',
  };
}

/** The day visit tracking was fixed: visits before it merged return visits
 *  into the first one and recorded no time on page. */
export const TRACKING_RELIABLE_SINCE = '2026-12-21';
const RANGE_KEY = 'fastoosh_admin_visitors_range';

const RANGES: { id: VisitRange; label: string; days: number | null }[] = [
  { id: '24h', label: '24h',      days: 1 },
  { id: '7d',  label: '7 days',   days: 7 },
  { id: '30d', label: '30 days',  days: 30 },
  { id: '90d', label: '90 days',  days: 90 },
  { id: 'all', label: 'All time', days: null },
];

type Section = 'overview' | 'pages' | 'projects' | 'journeys' | 'campaigns';
const SECTIONS: { id: Section; label: string; icon: React.ReactNode }[] = [
  { id: 'overview',  label: 'Overview',           icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { id: 'pages',     label: 'Pages',              icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'projects',  label: 'Projects & videos',  icon: <Film className="w-3.5 h-3.5" /> },
  { id: 'journeys',  label: 'Visit by visit',     icon: <Route className="w-3.5 h-3.5" /> },
  { id: 'campaigns', label: 'Campaign links',     icon: <Link2 className="w-3.5 h-3.5" /> },
];

/** One meaning per word, shown behind each ⓘ. */
export const DEFINITIONS = {
  visit:       'One visit = one person browsing until they leave or stay inactive for 30 minutes. Robots and your own browser (any browser signed in to this admin) are not counted.',
  avgTime:     'Time spent on pages, averaged over the visits where it was recorded.',
  bounce:      'Share of visits that saw a single page for less than 30 seconds.',
  pages:       'Pages opened per visit, on average.',
  contacts:    'Visits where someone sent the contact form or clicked your email, WhatsApp or phone link.',
  enquiries:   'Messages sent through the contact form in this period (counted from your inbox).',
  toolActions: 'Visits that clicked buy, downloaded a free tool or bought one.',
  showreel:    'Visits where someone pressed play on the showreel (autoplay is not counted).',
};

interface Totals {
  visits: number; measured: number; avgTime: number | null; bounceRate: number | null;
  pagesPerVisit: number; contacts: number; enquiries: number; toolActions: number; showreelPlays: number;
}
interface SourceRow { name: string; visits: number; avgTime: number | null; bounceRate: number | null; contacts: number; toolActions: number; }
interface FunnelStep { key: string; label: string; count: number; }
interface VisitorsData {
  totals: Totals;
  series: { date: string; visits: number; contacts: number }[];
  sources: SourceRow[];
  countries: { code: string; visits: number }[];
  unknownCountry: number;
  devices: { device: string; visits: number }[];
  pages: { path: string; views: number; visits: number; avgTime: number; topSource: string | null }[];
  projects: { title: string; opens: number; plays: number }[];
  funnels: { studio: FunnelStep[]; tools: FunnelStep[] };
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtTime(s: number | null | undefined) {
  if (s == null) return '—';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);

function countryLabel(code: string) {
  const flag = code.length === 2
    ? String.fromCodePoint(...[...code.toUpperCase()].map(ch => 0x1f1e6 + ch.charCodeAt(0) - 65))
    : '🌍';
  let name = code;
  try { name = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; } catch { /* keep code */ }
  return `${flag} ${name}`;
}

function pageName(path: string) {
  if (path === '/') return 'Home';
  return path.replace(/^\//, '').replace(/-/g, ' ');
}

function rangeStartIso(range: VisitRange): string | null {
  const r = RANGES.find(x => x.id === range);
  if (!r?.days) return null;
  if (r.days === 1) return new Date(Date.now() - 24 * 3600000).toISOString();
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (r.days - 1));
  return d.toISOString();
}

function Def({ text }: { text: string }) {
  return (
    <span className="inline-flex align-middle ml-1 text-white/25 hover:text-white/60 cursor-help" title={text} aria-label={text}>
      <Info className="w-3 h-3" />
    </span>
  );
}

function Kpi({ label, value, sub, def, icon, color }: {
  label: string; value: string; sub?: string; def: string; icon: React.ReactNode; color: string;
}) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/3 p-4 relative overflow-hidden">
      <div className="absolute -top-4 -right-4 w-14 h-14 rounded-full blur-xl opacity-15 pointer-events-none" style={{ background: color }} />
      <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2" style={{ background: `${color}15`, border: `1px solid ${color}25` }}>
        <span style={{ color }}>{icon}</span>
      </div>
      <p className="text-white font-bold text-xl tabular-nums">{value}</p>
      <p className="text-white/40 text-[11px]">{label}<Def text={def} /></p>
      {sub && <p className="text-white/25 text-[11px] mt-0.5">{sub}</p>}
    </div>
  );
}

function Funnel({ title, steps, color, note }: { title: string; steps: FunnelStep[]; color: string; note?: string }) {
  const base = steps[0]?.count || 0;
  return (
    <GlassCard className="p-5">
      <h3 className="text-white font-semibold mb-1">{title}</h3>
      {note && <p className="text-white/30 text-xs mb-4">{note}</p>}
      <div className="space-y-3">
        {steps.map((s, i) => (
          <div key={s.key}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-white/70">{s.label}</span>
              <span className="text-white/50 tabular-nums">
                {s.count.toLocaleString('en-US')}{i > 0 && <span className="text-white/30"> · {pct(s.count, base)}%</span>}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/5">
              <div className="h-1.5 rounded-full" style={{ width: `${Math.max(pct(s.count, base), s.count > 0 ? 2 : 0)}%`, background: color }} />
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function ChartTip({ active, payload, label, fmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#1a1025]/95 px-3 py-2.5 text-xs">
      <p className="text-white/50 mb-1.5">{fmt(label)}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-2 text-white">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
          <span className="text-white/60">{p.name}:</span>
          <span className="font-semibold tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────

export function VisitorsTab() {
  const [range, setRangeState] = useState<VisitRange>(() => {
    try { return (localStorage.getItem(RANGE_KEY) as VisitRange) || '30d'; } catch { return '30d'; }
  });
  const setRange = (r: VisitRange) => {
    setRangeState(r);
    try { localStorage.setItem(RANGE_KEY, r); } catch { /* private mode */ }
  };
  const [section, setSection] = useState<Section>('overview');
  const [data, setData]       = useState<VisitorsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const qs = new URLSearchParams({ tz: String(new Date().getTimezoneOffset()) });
      const from = rangeStartIso(range);
      if (from) qs.set('from', from);
      if (range === '24h') qs.set('hourly', '1');
      const res = await fetch(`${API_BASE}/admin/visitors?${qs}`, { headers: getAuthHeaders() });
      if (res.status === 404) { setData(null); setError('Update the server to see this screen (the Visitors report is new).'); return; }
      const json = await res.json().catch(() => null);
      if (json?.success) setData(json.data);
      else setError(json?.error || 'Could not load visitors');
    } catch (e: any) {
      setError(e?.message || 'Network error');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { load(); }, [load]);

  // The table of the open section, for the chosen dates, as a CSV file.
  const exportSection = () => {
    if (!data) return;
    const name = `visitors-${section}-${range}`;
    if (section === 'pages') {
      downloadCSV(name, ['Page', 'Path', 'Visits', 'Times opened', 'Avg time (s)', 'Main source'],
        data.pages.map(p => [pageName(p.path), p.path, p.visits, p.views, p.avgTime, p.topSource]));
    } else if (section === 'projects') {
      downloadCSV(name, ['Project', 'Visits that opened it', 'Visits that played a video'],
        data.projects.map(p => [p.title, p.opens, p.plays]));
    } else {
      downloadCSV(name, ['Source', 'Visits', 'Avg time (s)', 'Bounce rate %', 'Contacted you', 'Tool actions'],
        data.sources.map(s => [s.name, s.visits, s.avgTime, s.bounceRate, s.contacts, s.toolActions]));
    }
  };

  const from = rangeStartIso(range);
  const beforeFix = !from || from.slice(0, 10) < TRACKING_RELIABLE_SINCE;
  const fixDate = new Date(`${TRACKING_RELIABLE_SINCE}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const fmtX = (d: string) => {
    if (range === '24h') return `${String(new Date(d).getHours()).padStart(2, '0')}:00`;
    const [, m, day] = d.split('-');
    return `${Number(day)}/${Number(m)}`;
  };
  const fmtTip = (d: string) => {
    if (range === '24h') {
      const a = new Date(d), b = new Date(a.getTime() + 3600000);
      const h = (x: Date) => `${String(x.getHours()).padStart(2, '0')}:00`;
      return `${h(a)}–${h(b)}`;
    }
    return new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  const t = data?.totals;

  return (
    <div className="space-y-6">
      {/* Header + shared range */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center">
            <Users className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Visitors</h2>
            <p className="text-white/35 text-xs">Who came, from where, and what they did. One date range for every section.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-1" role="group" aria-label="Date range">
            <Calendar className="w-3.5 h-3.5 text-white/30 ml-1.5" />
            {RANGES.map(r => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                aria-pressed={range === r.id}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${range === r.id ? 'bg-purple-600 text-white' : 'text-white/40 hover:text-white/70'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {data && (section === 'overview' || section === 'pages' || section === 'projects') && (
            <button onClick={exportSection} title="Download this table as a CSV file"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 hover:text-white text-xs font-medium">
              <Download className="w-3.5 h-3.5" />CSV
            </button>
          )}
          <button onClick={load} disabled={loading} title="Refresh"
            className="p-2 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 disabled:opacity-40">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {beforeFix && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-xs text-amber-200/80 flex gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-400" />
          <p>
            This period includes visits from before <strong>{fixDate}</strong>. Until then, a returning visitor's visits were
            merged into their first one, time on page was not recorded, and robots and your own visits were counted.
            Numbers from that time are not comparable with newer ones. Time and bounce rate use only the visits where time was recorded.
          </p>
        </div>
      )}

      {/* Sections */}
      <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/8 w-fit flex-wrap">
        {SECTIONS.map(s => (
          <button key={s.id} onClick={() => setSection(s.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${section === s.id ? 'bg-purple-500/20 text-white border border-purple-500/30' : 'text-white/40 hover:text-white/70'}`}>
            {s.icon}{s.label}
          </button>
        ))}
      </div>

      {error && section !== 'journeys' && section !== 'campaigns' && (
        <GlassCard className="p-6 text-center"><p className="text-white/50 text-sm">{error}</p></GlassCard>
      )}
      {loading && !data && !error && section !== 'journeys' && section !== 'campaigns' && (
        <div className="h-64 rounded-2xl bg-white/5 animate-pulse" />
      )}

      {/* ── Overview ── */}
      {section === 'overview' && data && t && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Kpi label="Visits" value={t.visits.toLocaleString('en-US')} def={DEFINITIONS.visit} icon={<Users className="w-4 h-4" />} color="#22d3ee"
              sub={t.measured < t.visits ? `${t.measured.toLocaleString('en-US')} with time recorded` : undefined} />
            <Kpi label="Average time" value={fmtTime(t.avgTime)} def={DEFINITIONS.avgTime} icon={<Clock className="w-4 h-4" />} color="#60a5fa" />
            <Kpi label="Bounce rate" value={t.bounceRate == null ? '—' : `${t.bounceRate}%`} def={DEFINITIONS.bounce} icon={<LogOut className="w-4 h-4" />} color="#f87171" />
            <Kpi label="Pages per visit" value={String(t.pagesPerVisit)} def={DEFINITIONS.pages} icon={<Layers className="w-4 h-4" />} color="#a78bfa" />
            <Kpi label="Contacts" value={t.contacts.toLocaleString('en-US')} def={DEFINITIONS.contacts} icon={<Mail className="w-4 h-4" />} color="#a855f7"
              sub={`${t.enquiries} enquir${t.enquiries === 1 ? 'y' : 'ies'} by form`} />
            <Kpi label="Tool actions" value={t.toolActions.toLocaleString('en-US')} def={DEFINITIONS.toolActions} icon={<Wrench className="w-4 h-4" />} color="#f59e0b" />
          </div>

          <GlassCard className="p-5">
            <h3 className="text-white font-semibold mb-4">Visits {range === '24h' ? 'per hour' : 'per day'}</h3>
            {data.series.every(d => d.visits === 0) ? (
              <p className="text-white/30 text-sm text-center py-16">No visits in this period</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={data.series} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="visGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis dataKey="date" tickFormatter={fmtX} tick={{ fill: '#ffffff40', fontSize: 10 }} axisLine={{ stroke: '#ffffff10' }} tickLine={false} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={{ fill: '#ffffff40', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip fmt={fmtTip} />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', color: '#ffffff60' }} />
                  <Area type="monotone" dataKey="visits" name="Visits" stroke="#22d3ee" strokeWidth={2} fill="url(#visGrad)" />
                  <Area type="monotone" dataKey="contacts" name="Contacts" stroke="#a855f7" strokeWidth={2} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Funnel title="Studio" color="linear-gradient(90deg,#a855f7,#60a5fa)" steps={data.funnels.studio}
              note="From a visit to contacting you. Each step counts visits that reached it." />
            <Funnel title="Tools" color="linear-gradient(90deg,#f59e0b,#fb7185)" steps={data.funnels.tools}
              note="From a visit to a download or a sale." />
          </div>

          <GlassCard className="p-5 overflow-x-auto">
            <h3 className="text-white font-semibold mb-4">Where visits come from</h3>
            {data.sources.length === 0 ? <p className="text-white/30 text-sm">No visits in this period</p> : (
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-white/35 text-xs text-left">
                    <th className="font-medium pb-2">Source</th>
                    <th className="font-medium pb-2 text-right">Visits<Def text={DEFINITIONS.visit} /></th>
                    <th className="font-medium pb-2 text-right">Avg time<Def text={DEFINITIONS.avgTime} /></th>
                    <th className="font-medium pb-2 text-right">Bounce<Def text={DEFINITIONS.bounce} /></th>
                    <th className="font-medium pb-2 text-right">Contacts<Def text={DEFINITIONS.contacts} /></th>
                    <th className="font-medium pb-2 text-right">Tool actions<Def text={DEFINITIONS.toolActions} /></th>
                  </tr>
                </thead>
                <tbody>
                  {data.sources.map(s => (
                    <tr key={s.name} className="border-t border-white/5">
                      <td className="py-2 text-white/80">{s.name}</td>
                      <td className="py-2 text-right tabular-nums text-white/70">{s.visits} <span className="text-white/30 text-xs">{pct(s.visits, t.visits)}%</span></td>
                      <td className="py-2 text-right tabular-nums text-white/60">{fmtTime(s.avgTime)}</td>
                      <td className="py-2 text-right tabular-nums text-white/60">{s.bounceRate == null ? '—' : `${s.bounceRate}%`}</td>
                      <td className="py-2 text-right tabular-nums text-white/60">{s.contacts || '—'}</td>
                      <td className="py-2 text-right tabular-nums text-white/60">{s.toolActions || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <GlassCard className="p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><Globe className="w-4 h-4 text-cyan-400" />Countries</h3>
              {data.countries.length === 0 ? <p className="text-white/30 text-sm">No country data</p> : (
                <div className="space-y-2.5">
                  {data.countries.map(c => (
                    <div key={c.code}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/75">{countryLabel(c.code)}</span>
                        <span className="text-white/50 tabular-nums">{c.visits}</span>
                      </div>
                      <div className="h-1 rounded-full bg-white/5"><div className="h-1 rounded-full bg-cyan-400/70" style={{ width: `${pct(c.visits, data.countries[0].visits)}%` }} /></div>
                    </div>
                  ))}
                  {data.unknownCountry > 0 && <p className="text-white/25 text-xs pt-1">+ {data.unknownCountry} with unknown country</p>}
                </div>
              )}
            </GlassCard>
            <GlassCard className="p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><Monitor className="w-4 h-4 text-blue-400" />Devices</h3>
              {data.devices.length === 0 ? <p className="text-white/30 text-sm">No visits</p> : (
                <div className="space-y-2.5">
                  {data.devices.map(d => (
                    <div key={d.device}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/75 capitalize">{d.device}</span>
                        <span className="text-white/50 tabular-nums">{d.visits} · {pct(d.visits, t.visits)}%</span>
                      </div>
                      <div className="h-1 rounded-full bg-white/5"><div className="h-1 rounded-full bg-blue-400/70" style={{ width: `${pct(d.visits, t.visits)}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {/* ── Pages ── */}
      {section === 'pages' && data && (
        <GlassCard className="p-5 overflow-x-auto">
          <h3 className="text-white font-semibold mb-1">Pages</h3>
          <p className="text-white/30 text-xs mb-4">Visits that opened each page, how many times it was opened, and the average time on it.</p>
          {data.pages.length === 0 ? <p className="text-white/30 text-sm">No pages opened in this period</p> : (
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-white/35 text-xs text-left">
                  <th className="font-medium pb-2">Page</th>
                  <th className="font-medium pb-2 text-right">Visits<Def text={DEFINITIONS.visit} /></th>
                  <th className="font-medium pb-2 text-right">Opened</th>
                  <th className="font-medium pb-2 text-right">Avg time<Def text="Average time per opening of this page, where it was recorded." /></th>
                  <th className="font-medium pb-2 text-right">Main source</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map(p => (
                  <tr key={p.path} className="border-t border-white/5">
                    <td className="py-2 text-white/80 capitalize" title={p.path}>{pageName(p.path)}</td>
                    <td className="py-2 text-right tabular-nums text-white/70">{p.visits}</td>
                    <td className="py-2 text-right tabular-nums text-white/50">{p.views}</td>
                    <td className="py-2 text-right tabular-nums text-white/60">{p.avgTime ? fmtTime(p.avgTime) : '—'}</td>
                    <td className="py-2 text-right text-white/50">{p.topSource ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </GlassCard>
      )}

      {/* ── Projects & videos ── */}
      {section === 'projects' && (
        <div className="space-y-6">
          {data && (
            <GlassCard className="p-5 overflow-x-auto">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                <div>
                  <h3 className="text-white font-semibold">Projects opened</h3>
                  <p className="text-white/30 text-xs">Visits that opened a project (its page or its video window) and visits that played one of its videos.</p>
                </div>
                <p className="text-white/50 text-xs">Showreel played: <span className="text-white tabular-nums">{data.totals.showreelPlays}</span><Def text={DEFINITIONS.showreel} /></p>
              </div>
              {data.projects.length === 0 ? <p className="text-white/30 text-sm">No projects opened in this period</p> : (
                <table className="w-full text-sm min-w-[420px]">
                  <thead>
                    <tr className="text-white/35 text-xs text-left">
                      <th className="font-medium pb-2">Project</th>
                      <th className="font-medium pb-2 text-right">Opened</th>
                      <th className="font-medium pb-2 text-right">Video played</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.projects.map(p => (
                      <tr key={p.title} className="border-t border-white/5">
                        <td className="py-2 text-white/80">{p.title}</td>
                        <td className="py-2 text-right tabular-nums text-white/70">{p.opens}</td>
                        <td className="py-2 text-right tabular-nums text-white/60">{p.plays || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </GlassCard>
          )}
          <div>
            <p className="text-white/40 text-xs mb-3">Watch time per video, <strong className="text-white/60">all time</strong> (not affected by the date range):</p>
            <VideoStatsTab />
          </div>
        </div>
      )}

      {/* ── Visit by visit ── */}
      {section === 'journeys' && <BehaviorTab range={range} journeysOnly />}

      {/* ── Campaign links ── */}
      {section === 'campaigns' && (
        <div className="space-y-3">
          <p className="text-white/40 text-xs">Make tracked links for posts, emails and ads. Their results are counted over <strong className="text-white/60">all time</strong>.</p>
          <UTMBuilder />
        </div>
      )}
    </div>
  );
}
