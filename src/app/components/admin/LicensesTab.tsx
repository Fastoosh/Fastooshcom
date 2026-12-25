import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { AdminSelect } from './AdminSelect';
import {
  RefreshCw, Search, Plus, X, Mail, Ban, RotateCcw, KeyRound,
  Infinity as InfinityIcon, Clock, Monitor, Copy, Check, Minus, Pencil,
} from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { PersonLink } from './PersonPanel';
import { downloadCSV } from './adminShared';
import { RefundsCard } from './RefundsCard';
import { RefundsTable, type Refund } from './RefundsTable';
import { DATE_CHOICES, STATUS_STYLES, SortHeader, choices, refundAmount, REFUND_LABEL, type Sort } from './licenseTable';
import { Download } from 'lucide-react';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

interface License {
  id: string;
  license_key: string;
  email: string;
  customer_name?: string | null;
  product_id: string;
  product_name: string;
  plan_tier: string;
  type: 'lifetime' | 'subscription';
  status: 'active' | 'revoked' | 'expired' | 'past_due';
  machine_limit: number;
  machines_used: number;
  expires_at: string | null;
  provider: string;
  created_at: string;
}

function getAuthHeaders() {
  const token = localStorage.getItem('admin_token');
  return {
    'Authorization': `Bearer ${publicAnonKey}`,
    'X-Admin-Token': token || '',
    'Content-Type': 'application/json',
  };
}

function fmtDate(d: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// Filters applied in the page (status and type are filtered by the server).
const NO_FILTERS = { product: 'all', plan: 'all', source: 'all', machines: 'all', created: 'all' };

type SortKey = 'created' | 'customer' | 'product' | 'type' | 'machines' | 'status' | 'expires';
const sortValue: Record<SortKey, (l: License) => string | number> = {
  created:  l => Date.parse(l.created_at) || 0,
  customer: l => (l.email || '').toLowerCase(),
  product:  l => `${l.product_name} ${l.plan_tier}`.toLowerCase(),
  type:     l => l.type,
  machines: l => l.machines_used,
  status:   l => l.status,
  expires:  l => (l.expires_at && l.type !== 'lifetime' ? Date.parse(l.expires_at) : Infinity), // lifetime never expires
};

export function LicensesTab() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  // Pre-fill from the admin search (?q=...) and follow later searches.
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
  }, [searchParams]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [filters, setFilters] = useState(NO_FILTERS);
  const setFilter = (k: keyof typeof NO_FILTERS) => (v: string) => setFilters(p => ({ ...p, [k]: v }));
  const [sort, setSort] = useState<Sort<SortKey>>({ key: 'created', dir: -1 });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const [view, setView] = useState<'licenses' | 'refunds'>('licenses');
  const [refunds, setRefunds] = useState<{ list: Refund[]; sales: number; loading: boolean; error: string }>({ list: [], sales: 0, loading: true, error: '' });
  const [tools, setTools] = useState<string[]>([]);

  const flash = (kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      // "refund:…" is not a status the server knows: those are filtered in the page.
      if (statusFilter !== 'all' && !statusFilter.startsWith('refund:')) params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      const res = await fetch(`${API_BASE}/admin/licenses?${params}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load licenses');
      setLicenses(data.licenses ?? []);
    } catch (e: any) {
      setError(e.message || 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => { load(); }, [load]);

  const loadRefunds = useCallback(async (fresh = false) => {
    setRefunds(r => ({ ...r, loading: true, error: '' }));
    try {
      const res = await fetch(`${API_BASE}/admin/refunds/list${fresh ? '?fresh=1' : ''}`, { headers: getAuthHeaders(), cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!json?.success) throw new Error(json?.error || (res.status === 404 ? 'The server needs its update before refunds can be listed here.' : 'The refunds could not be loaded. Try again.'));
      setRefunds({ list: json.data?.refunds ?? [], sales: json.data?.sales ?? 0, loading: false, error: '' });
    } catch (e: any) {
      setRefunds(r => ({ ...r, loading: false, error: e.message }));
    }
  }, []);
  useEffect(() => { loadRefunds(); }, [loadRefunds]);

  // Every tool on the site can be picked in the filters, even before its first sale.
  useEffect(() => {
    fetch(`${API_BASE}/tools`, { headers: getAuthHeaders() }).then(r => r.json())
      .then(d => setTools((d.data ?? []).map((t: any) => t.name).filter(Boolean))).catch(() => {});
  }, []);

  const refundByKey = useMemo(() => new Map(refunds.list.filter(r => r.license_key).map(r => [r.license_key!, r])), [refunds.list]);

  // Client-side search by email or key (server already filtered status/type).
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const days = Number(filters.created);
    const since = days ? Date.now() - days * 86400000 : 0;
    const by = sortValue[sort.key];
    return licenses.filter(l =>
      (!q || l.email?.toLowerCase().includes(q) || l.license_key.toLowerCase().includes(q) || l.customer_name?.toLowerCase().includes(q)) &&
      (!statusFilter.startsWith('refund:') || refundByKey.get(l.license_key)?.kind === statusFilter.slice(7)) &&
      (filters.product === 'all' || l.product_name === filters.product) &&
      (filters.plan === 'all' || l.plan_tier === filters.plan) &&
      (filters.source === 'all' || l.provider === filters.source) &&
      (filters.machines === 'all' ||
        (filters.machines === 'none' && l.machines_used === 0) ||
        (filters.machines === 'some' && l.machines_used > 0) ||
        (filters.machines === 'full' && l.machines_used >= l.machine_limit)) &&
      (!since || Date.parse(l.created_at) >= since)
    ).sort((a, b) => {
      const x = by(a), y = by(b);
      return x === y ? 0 : (x < y ? -1 : 1) * sort.dir;
    });
  }, [licenses, search, filters, sort, statusFilter, refundByKey]);

  const filtering = !!search.trim() || statusFilter !== 'all' || typeFilter !== 'all' || Object.values(filters).some(v => v !== 'all');
  const clearFilters = () => { setSearch(''); setStatusFilter('all'); setTypeFilter('all'); setFilters(NO_FILTERS); };

  const stats = useMemo(() => ({
    total: licenses.length,
    active: licenses.filter(l => l.status === 'active').length,
    subscription: licenses.filter(l => l.type === 'subscription').length,
    lifetime: licenses.filter(l => l.type === 'lifetime').length,
  }), [licenses]);

  const action = async (path: string, body: Record<string, unknown>, okMsg: string): Promise<boolean> => {
    setBusyKey(String(body.license_key ?? ''));
    try {
      const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Action failed');
      flash('ok', okMsg);
      await load();
      return true;
    } catch (e: any) {
      flash('err', e.message || 'Action failed');
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-xl border ${
          toast.kind === 'ok' ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200' : 'bg-red-500/15 border-red-500/30 text-red-200'
        }`}>{toast.msg}</div>
      )}

      {/* Header + stats */}
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-white">Licenses</h2>
            <p className="text-white/40 text-sm mt-0.5">Manage FSTH licenses across all products</p>
          </div>
          {view === 'licenses' && <div className="flex gap-2">
            <Button onClick={() => setShowCreate(true)} className="cursor-pointer bg-violet-600 hover:bg-violet-500 text-white">
              <Plus className="w-4 h-4 mr-1.5" /> Create License
            </Button>
            <Button onClick={() => downloadCSV('licenses',
                ['Email', 'Name', 'Product', 'Plan', 'Type', 'Status', 'Machines used', 'Machine limit', 'License key', 'Provider', 'Created', 'Expires', 'Refund', 'Refunded amount'],
                filtered.map(l => [l.email, l.customer_name, l.product_name, l.plan_tier, l.type, l.status, l.machines_used, l.machine_limit, l.license_key, l.provider, l.created_at, l.expires_at,
                  refundByKey.has(l.license_key) ? REFUND_LABEL[refundByKey.get(l.license_key)!.kind] : '', refundByKey.get(l.license_key)?.amount ?? '']))}
              disabled={!filtered.length} variant="outline" title="Download the licenses shown as a CSV file"
              className="cursor-pointer bg-white/5 border-white/15 text-white/70 hover:bg-white/10">
              <Download className="w-4 h-4 mr-1.5" /> CSV
            </Button>
            <Button onClick={load} variant="outline" className="cursor-pointer bg-white/5 border-white/15 text-white/70 hover:bg-white/10">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>}
        </div>

        <div role="tablist" aria-label="Licenses and refunds" className="inline-flex gap-1 p-1 rounded-xl bg-white/4 border border-white/8">
          {([['licenses', 'Licenses', null], ['refunds', 'Refunds', refunds.list.length]] as const).map(([v, label, n]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`cursor-pointer px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${view === v ? 'bg-violet-600 text-white' : 'text-white/55 hover:text-white hover:bg-white/5'}`}>
              {label}{!!n && <span className="ml-1.5 text-xs opacity-70">{n}</span>}
            </button>
          ))}
        </div>

        {view === 'licenses' && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {[
            { label: 'Total', value: stats.total, cls: 'text-white' },
            { label: 'Active', value: stats.active, cls: 'text-emerald-300' },
            { label: 'Subscription', value: stats.subscription, cls: 'text-sky-300' },
            { label: 'Lifetime', value: stats.lifetime, cls: 'text-amber-300' },
          ].map(s => (
            <div key={s.label} className="rounded-xl bg-white/4 border border-white/8 px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-white/35">{s.label}</p>
              <p className={`text-2xl font-bold ${s.cls}`}>{s.value}</p>
            </div>
          ))}
        </div>}
      </GlassCard>

      {view === 'refunds' && <>
        <RefundsCard apiBase={API_BASE} headers={getAuthHeaders} onChecked={cancelled => { loadRefunds(true); if (cancelled) load(); }} />
        <RefundsTable refunds={refunds.list} sales={refunds.sales} tools={tools} loading={refunds.loading} error={refunds.error} />
      </>}

      {/* Table */}
      {view === 'licenses' && <GlassCard className="p-0 overflow-hidden">
        {/* Filters */}
        <div className="p-4 border-b border-white/10 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input
              placeholder="Search email, name, or key…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 bg-black/40 border-white/15 text-white"
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 xl:flex gap-2">
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Status">
              <AdminSelect value={statusFilter} onChange={setStatusFilter} options={[ { value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'past_due', label: 'Past due' }, { value: 'expired', label: 'Expired' }, { value: 'revoked', label: 'Revoked' }, ...(['full', 'partial', 'dispute'] as const).map(k => ({ value: `refund:${k}`, label: REFUND_LABEL[k] })) ]} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Type">
              <AdminSelect value={typeFilter} onChange={setTypeFilter} options={[ { value: 'all', label: 'All types' }, { value: 'lifetime', label: 'Lifetime' }, { value: 'subscription', label: 'Subscription' } ]} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Machines">
              <AdminSelect value={filters.machines} onChange={setFilter('machines')} options={[{ value: 'all', label: 'Any machines' }, { value: 'none', label: 'Not activated' }, { value: 'some', label: 'Activated' }, { value: 'full', label: 'Limit reached' }]} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Created">
              <AdminSelect value={filters.created} onChange={setFilter('created')} options={DATE_CHOICES} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Tool">
              <AdminSelect value={filters.product} onChange={setFilter('product')} options={choices('All tools', [...tools, ...licenses.map(l => l.product_name)], filters.product)} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Plan">
              <AdminSelect value={filters.plan} onChange={setFilter('plan')} options={choices('All plans', licenses.map(l => l.plan_tier), filters.plan)} />
            </div>
            <div className="min-w-0 xl:flex-1 xl:max-w-44" aria-label="Source">
              <AdminSelect value={filters.source} onChange={setFilter('source')} options={choices('All sources', licenses.map(l => l.provider), filters.source)} />
            </div>
          </div>
          <div className="flex items-center gap-3 min-h-5 text-xs text-white/40">
            {!loading && <span>{filtered.length} {filtered.length === 1 ? 'license' : 'licenses'}{licenses.length >= 500 && ' (from the newest 500)'}</span>}
            {filtering && (
              <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-purple-300 hover:text-purple-200 transition-colors">
                <X className="w-3 h-3" /> Clear filters
              </button>
            )}
          </div>
        </div>
        {error && (
          <div className="p-4 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm">{error}</div>
        )}
        {loading ? (
          <div className="py-16 text-center text-white/30 text-sm">Loading licenses…</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-white/30 text-sm">No licenses match.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/35">
                  <SortHeader label="License · Created" k="created" sort={sort} onSort={setSort} bigFirst />
                  <SortHeader label="Customer" k="customer" sort={sort} onSort={setSort} />
                  <SortHeader label="Product · Tier" k="product" sort={sort} onSort={setSort} />
                  <SortHeader label="Type" k="type" sort={sort} onSort={setSort} />
                  <SortHeader label="Machines" k="machines" sort={sort} onSort={setSort} bigFirst />
                  <SortHeader label="Status" k="status" sort={sort} onSort={setSort} />
                  <SortHeader label="Expires" k="expires" sort={sort} onSort={setSort} />
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => copyKey(l.license_key)}
                        title="Copy key"
                        className="flex items-center gap-1.5 font-mono text-xs text-purple-300 hover:text-purple-200 transition-colors"
                      >
                        {l.license_key}
                        {copiedKey === l.license_key ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 opacity-40" />}
                      </button>
                      <p className="text-[10px] text-white/25 mt-0.5"><span className="capitalize">{l.provider}</span> · {fmtDate(l.created_at)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-white/80"><PersonLink email={l.email} /></p>
                      {l.customer_name && <p className="text-[11px] text-white/35">{l.customer_name}</p>}
                    </td>
                    <td className="px-4 py-3 text-white/70">
                      {l.product_name}
                      <span className="text-white/35 capitalize"> · {l.plan_tier}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs text-white/60">
                        {l.type === 'lifetime'
                          ? <><InfinityIcon className="w-3.5 h-3.5 text-amber-400" /> Lifetime</>
                          : <><Clock className="w-3.5 h-3.5 text-sky-400" /> Sub</>}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <MachineLimit
                        used={l.machines_used}
                        limit={l.machine_limit}
                        busy={busyKey === l.license_key}
                        onSave={n => action('/admin/licenses/update', { license_key: l.license_key, machine_limit: n }, `This license now allows ${n} ${n === 1 ? 'machine' : 'machines'}`)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${STATUS_STYLES[l.status] ?? STATUS_STYLES.expired}`}>
                        {l.status.replace('_', ' ')}
                      </span>
                      {refundByKey.has(l.license_key) && (
                        <p className="mt-1 text-[11px] text-amber-300/90 whitespace-nowrap">{REFUND_LABEL[refundByKey.get(l.license_key)!.kind]}: {refundAmount(refundByKey.get(l.license_key)!)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-white/50 text-xs">{l.type === 'lifetime' ? '—' : fmtDate(l.expires_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button" title="Resend license email"
                          disabled={busyKey === l.license_key}
                          onClick={() => action('/admin/licenses/reissue', { license_key: l.license_key }, 'License email resent')}
                          className="p-1.5 rounded-lg text-white/40 hover:text-sky-300 hover:bg-sky-500/10 transition-colors disabled:opacity-40"
                        ><Mail className="w-3.5 h-3.5" /></button>
                        {l.status === 'revoked' ? (
                          <button
                            type="button" title="Un-revoke"
                            disabled={busyKey === l.license_key}
                            onClick={() => action('/admin/licenses/unrevoke', { license_key: l.license_key }, 'License re-activated')}
                            className="p-1.5 rounded-lg text-white/40 hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors disabled:opacity-40"
                          ><RotateCcw className="w-3.5 h-3.5" /></button>
                        ) : (
                          <button
                            type="button" title="Revoke"
                            disabled={busyKey === l.license_key}
                            onClick={() => {
                              const reason = prompt('Revoke reason? (optional)') ?? undefined;
                              action('/admin/licenses/revoke', { license_key: l.license_key, reason }, 'License revoked');
                            }}
                            className="p-1.5 rounded-lg text-white/40 hover:text-red-300 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                          ><Ban className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>}

      {showCreate && <CreateLicenseModal onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); load(); flash('ok', 'License created'); }} flash={flash} />}
    </div>
  );
}

// ── Machines: used / allowed, with a small editor for the allowed number ─────────
const MAX_MACHINES = 999;

function MachineLimit({ used, limit, busy, onSave }: {
  used: number; limit: number; busy: boolean; onSave: (n: number) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const n = Number(draft);
  const valid = Number.isInteger(n) && n >= 1 && n <= MAX_MACHINES;
  const step = (by: number) => setDraft(String(Math.min(MAX_MACHINES, Math.max(1, (valid ? n : limit) + by))));
  const save = async () => {
    if (!valid || busy) return;
    if (n === limit || await onSave(n)) setDraft(null);
  };

  if (draft === null) {
    return (
      <button
        type="button" title="Change the number of machines" aria-label={`${used} of ${limit} machines used. Change the number of machines`}
        onClick={() => setDraft(String(limit))}
        className="group inline-flex items-center gap-1 text-xs text-white/60 hover:text-white transition-colors"
      >
        <Monitor className="w-3.5 h-3.5 text-white/30" />
        {used}/{limit}
        <Pencil className="w-3 h-3 text-white/30 group-hover:text-white/70" />
      </button>
    );
  }

  const btn = 'p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-30';
  return (
    <div className="w-44">
      <div className="flex items-center gap-0.5">
        <button type="button" aria-label="One machine less" disabled={busy || n <= 1} onClick={() => step(-1)} className={btn}><Minus className="w-3.5 h-3.5" /></button>
        <input
          autoFocus inputMode="numeric" aria-label="Machines allowed" value={draft} readOnly={busy}
          onChange={e => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
          onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setDraft(null); }}
          className="w-11 h-7 rounded-md bg-black/40 border border-white/15 text-center text-xs text-white outline-none focus:border-purple-400/60"
        />
        <button type="button" aria-label="One machine more" disabled={busy || n >= MAX_MACHINES} onClick={() => step(1)} className={btn}><Plus className="w-3.5 h-3.5" /></button>
        <button type="button" aria-label="Save" title="Save" disabled={busy || !valid} onClick={save} className={`${btn} text-emerald-300`}><Check className="w-3.5 h-3.5" /></button>
        <button type="button" aria-label="Cancel" title="Cancel" disabled={busy} onClick={() => setDraft(null)} className={btn}><X className="w-3.5 h-3.5" /></button>
      </div>
      {valid && n < used && (
        <p className="mt-1 text-[11px] leading-snug text-amber-300/90">
          {used} machines use it now. They keep working, but no new one can be added.
        </p>
      )}
    </div>
  );
}

// ── Create-license modal ────────────────────────────────────────────────────────
interface ToolOption {
  id: string;
  name: string;
  slug?: string;
  versions: Array<{
    id: string;
    versionType: string;
    pricingModel: 'subscription' | 'lifetime';
    monthlyPrice?: string | null;
    yearlyPrice?: string | null;
    lifetimePrice?: string | null;
  }>;
}

// A version is "free" (no license) when it has no price on any model.
const isFreeVersion = (v: ToolOption['versions'][number]) =>
  !v.monthlyPrice && !v.yearlyPrice && !v.lifetimePrice;

function CreateLicenseModal({ onClose, onCreated, flash }: {
  onClose: () => void;
  onCreated: () => void;
  flash: (k: 'ok' | 'err', m: string) => void;
}) {
  const [tools, setTools] = useState<ToolOption[]>([]);
  const [loadingTools, setLoadingTools] = useState(true);
  const [toolId, setToolId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [email, setEmail] = useState('');
  const [machineLimit, setMachineLimit] = useState('1');
  const [sendEmail, setSendEmail] = useState(true);
  const [trialEnabled, setTrialEnabled] = useState(false);
  const [expiresAt, setExpiresAt] = useState(''); // yyyy-mm-dd from date input
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  // Load tools + versions for the cascading dropdowns.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/tools`, { headers: getAuthHeaders() });
        const data = await res.json();
        const list: ToolOption[] = (data.data ?? data.tools ?? []).map((t: any) => ({
          id: t.id, name: t.name, slug: t.slug, versions: t.versions ?? [],
        }));
        // Only tools that have at least one paid (licensable) version.
        const licensable = list.filter(t => (t.versions ?? []).some(v => !isFreeVersion(v)));
        setTools(licensable);
        if (licensable.length === 1) setToolId(licensable[0].id);
      } catch {
        flash('err', 'Failed to load tools');
      } finally {
        setLoadingTools(false);
      }
    })();
  }, [flash]);

  const selectedTool = tools.find(t => t.id === toolId);
  const paidVersions = (selectedTool?.versions ?? []).filter(v => !isFreeVersion(v));
  const selectedVersion = paidVersions.find(v => v.id === versionId);

  const submit = async () => {
    if (!email.trim()) { flash('err', 'Customer email is required'); return; }
    if (!selectedTool)  { flash('err', 'Select a product'); return; }
    if (!selectedVersion) { flash('err', 'Select a version'); return; }
    setSaving(true);
    try {
      // Trial: an explicit expiry overrides the type's default. We send it as an
      // ISO string at end-of-day so a "1 week" trial lasts the full last day.
      let expiresOverride: string | undefined;
      if (trialEnabled && expiresAt) {
        expiresOverride = new Date(`${expiresAt}T23:59:59`).toISOString();
      }

      const res = await fetch(`${API_BASE}/admin/licenses/create`, {
        method: 'POST', headers: getAuthHeaders(),
        body: JSON.stringify({
          email: email.trim(),
          // product_id = tool slug (stable, human-readable) or id fallback.
          product_id: selectedTool.slug || selectedTool.id,
          plan_tier: selectedVersion.versionType,
          type: selectedVersion.pricingModel,
          machine_limit: Number(machineLimit) || 1,
          send_email: sendEmail,
          ...(expiresOverride ? { expires_at: expiresOverride } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Create failed');
      setResult(data.license_key);
    } catch (e: any) {
      flash('err', e.message || 'Create failed');
    } finally {
      setSaving(false);
    }
  };

  const versionLabel = (v: ToolOption['versions'][number]) => {
    const price = v.lifetimePrice || v.yearlyPrice || v.monthlyPrice || '';
    const model = v.pricingModel === 'lifetime' ? 'lifetime' : 'subscription';
    return `${v.versionType}${price ? ` · ${price}` : ''} (${model})`;
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0d0d0f] border border-white/12 rounded-2xl w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><KeyRound className="w-4 h-4 text-purple-400" /> Create License</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/8 text-white/40 hover:text-white/70"><X className="w-4 h-4" /></button>
        </div>

        {result ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-white/60 text-sm">License created for <strong className="text-white">{email}</strong></p>
            <div className="bg-black/50 border border-white/15 rounded-lg p-3">
              <span className="font-mono text-purple-300 text-sm">{result}</span>
            </div>
            <p className="text-white/35 text-xs">{sendEmail ? 'The license email was sent to the customer.' : 'No email was sent — share the key manually.'}</p>
            <Button onClick={onCreated} className="w-full bg-violet-600 hover:bg-violet-500 text-white cursor-pointer">Done</Button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Product */}
            <div>
              <label className="block text-xs text-white/40 mb-1.5">Product</label>
              <AdminSelect
                value={toolId}
                onChange={(v) => { setToolId(v); setVersionId(''); }}
                placeholder={loadingTools ? 'Loading…' : 'Select a product'}
                options={tools.map(t => ({ value: t.id, label: t.name }))}
              />
            </div>
            {/* Version / variant */}
            <div>
              <label className="block text-xs text-white/40 mb-1.5">Version</label>
              <AdminSelect
                value={versionId}
                onChange={setVersionId}
                placeholder={selectedTool ? 'Select a version' : 'Select a product first'}
                options={paidVersions.map(v => ({ value: v.id, label: versionLabel(v) }))}
              />
              {selectedVersion && (
                <p className="text-[11px] text-white/35 mt-1">
                  Type: <span className="capitalize text-white/55">{selectedVersion.pricingModel}</span>
                  {selectedVersion.pricingModel === 'subscription' && ' · expires in 33 days, renews on payment'}
                </p>
              )}
            </div>
            {/* Customer email + machines */}
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <div>
                <label className="block text-xs text-white/40 mb-1.5">Customer email</label>
                <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="customer@example.com" className="bg-black/40 border-white/15 text-white" />
              </div>
              <div className="w-24">
                <label className="block text-xs text-white/40 mb-1.5">Machines</label>
                <Input type="number" min={1} value={machineLimit} onChange={e => setMachineLimit(e.target.value)} className="bg-black/40 border-white/15 text-white" />
              </div>
            </div>
            {/* Trial / custom expiry */}
            <div className="rounded-lg bg-white/3 border border-white/8 p-3 space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={trialEnabled} onChange={e => setTrialEnabled(e.target.checked)} className="w-4 h-4 rounded bg-black/40 border-white/20 checked:bg-purple-500" />
                <span className="text-sm text-white/60">Trial / custom expiry</span>
              </label>
              {trialEnabled && (
                <div>
                  <div className="flex gap-1.5 mb-2">
                    {[
                      { label: '7 days', days: 7 },
                      { label: '14 days', days: 14 },
                      { label: '30 days', days: 30 },
                    ].map(p => (
                      <button
                        key={p.days}
                        type="button"
                        onClick={() => {
                          const d = new Date(Date.now() + p.days * 86400000);
                          setExpiresAt(d.toISOString().slice(0, 10));
                        }}
                        className="px-2.5 py-1 rounded-md text-xs bg-white/5 border border-white/10 text-white/60 hover:bg-purple-500/15 hover:text-purple-200 transition-colors"
                      >{p.label}</button>
                    ))}
                  </div>
                  <Input
                    type="date"
                    value={expiresAt}
                    min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                    onChange={e => setExpiresAt(e.target.value)}
                    className="bg-black/40 border-white/15 text-white"
                  />
                  <p className="text-[11px] text-white/35 mt-1">License stops working after this date, regardless of type.</p>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} className="w-4 h-4 rounded bg-black/40 border-white/20 checked:bg-purple-500" />
              <span className="text-sm text-white/60">Email the license key to the customer</span>
            </label>
            <Button onClick={submit} disabled={saving || !selectedVersion || !email.trim() || (trialEnabled && !expiresAt)} className="w-full bg-violet-600 hover:bg-violet-500 text-white cursor-pointer disabled:opacity-40">
              {saving ? 'Creating…' : 'Create License'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
