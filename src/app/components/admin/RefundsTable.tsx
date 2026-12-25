import { useMemo, useState } from 'react';
import { Copy, Check, Download, ExternalLink, Search, X } from 'lucide-react';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { AdminSelect } from './AdminSelect';
import { PersonLink } from './PersonPanel';
import { downloadCSV } from './adminShared';
import {
  DATE_CHOICES, REFUND_LABEL, REFUND_STYLE, STATUS_STYLES, SortHeader, cash, choices, refundAmount,
  type RefundInfo, type Sort,
} from './licenseTable';

export interface Refund extends RefundInfo {
  id: string;
  email: string;
  name: string;
  product: string;
  plan: string;
  bought_at: string;
  refunded_at: string | null;
  /** false: Gumroad didn't tell us the moment, so this is the day we noticed it. */
  exact: boolean;
  license_key: string | null;
  license_status: string | null;
  url: string;
}

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—');

type Key = 'date' | 'customer' | 'tool' | 'amount' | 'type' | 'key';
const sortValue: Record<Key, (r: Refund) => string | number> = {
  date:     r => Date.parse(r.refunded_at ?? '') || 0,
  customer: r => r.email.toLowerCase(),
  tool:     r => `${r.product} ${r.plan}`.toLowerCase(),
  amount:   r => r.amount ?? 0,
  type:     r => REFUND_LABEL[r.kind],
  key:      r => r.license_status ?? '',
};
const NO_FILTERS = { tool: 'all', type: 'all', key: 'all', date: 'all' };

/** Every refund and dispute: who, which tool, how much, when, and what happened to the key. */
export function RefundsTable({ refunds, sales, tools, loading, error }: {
  refunds: Refund[]; sales: number; tools: string[]; loading: boolean; error: string;
}) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<Sort<Key>>({ key: 'date', dir: -1 });
  const [copied, setCopied] = useState('');
  const set = (k: keyof typeof NO_FILTERS) => (v: string) => setFilters(p => ({ ...p, [k]: v }));

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const since = Number(filters.date) ? Date.now() - Number(filters.date) * 86400000 : 0;
    const by = sortValue[sort.key];
    return refunds.filter(r =>
      (!q || [r.email, r.name, r.license_key ?? ''].some(v => v.toLowerCase().includes(q))) &&
      (filters.tool === 'all' || r.product === filters.tool) &&
      (filters.type === 'all' || r.kind === filters.type) &&
      (filters.key === 'all' || (filters.key === 'none' ? !r.license_key : filters.key === 'off' ? r.license_status === 'revoked' : !!r.license_key && r.license_status !== 'revoked')) &&
      (!since || Date.parse(r.refunded_at ?? '') >= since)
    ).sort((a, b) => {
      const x = by(a), y = by(b);
      return x === y ? 0 : (x < y ? -1 : 1) * sort.dir;
    });
  }, [refunds, search, filters, sort]);

  // Money returned, per currency (there is normally just one).
  const totals = new Map<string, number>();
  for (const r of shown) if (r.amount) totals.set(r.currency, (totals.get(r.currency) ?? 0) + r.amount);
  const returned = [...totals].map(([cur, n]) => cash(n, cur)).join(' + ');
  const filtering = !!search.trim() || Object.values(filters).some(v => v !== 'all');

  const copy = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
  };

  return (
    <GlassCard className="p-0 overflow-hidden">
      <div className="p-4 border-b border-white/10 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input placeholder="Search email, name, or key…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-black/40 border-white/15 text-white" />
          </div>
          <Button
            onClick={() => downloadCSV('refunds',
              ['Refund date', 'Exact date', 'Email', 'Name', 'Tool', 'Plan', 'Type', 'Refunded', 'Paid', 'Currency', 'Bought', 'License key', 'Key status', 'Gumroad sale'],
              shown.map(r => [r.refunded_at, r.exact ? 'yes' : 'first seen', r.email, r.name, r.product, r.plan, REFUND_LABEL[r.kind], r.amount, r.paid, r.currency.trim(), r.bought_at, r.license_key, r.license_status, r.url]))}
            disabled={!shown.length} variant="outline" title="Download the refunds shown as a CSV file"
            className="cursor-pointer bg-white/5 border-white/15 text-white/70 hover:bg-white/10">
            <Download className="w-4 h-4 mr-1.5" /> CSV
          </Button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:flex gap-2">
          {([
            ['tool', 'Tool', choices('All tools', [...tools, ...refunds.map(r => r.product)], filters.tool)],
            ['type', 'Refund type', [{ value: 'all', label: 'All types' }, ...Object.entries(REFUND_LABEL).map(([value, label]) => ({ value, label }))]],
            ['key', 'Key', [{ value: 'all', label: 'Any key' }, { value: 'off', label: 'Key cancelled' }, { value: 'on', label: 'Key kept' }, { value: 'none', label: 'No key' }]],
            ['date', 'Refund date', DATE_CHOICES],
          ] as const).map(([k, label, options]) => (
            <div key={k} className="min-w-0 xl:flex-1 xl:max-w-52" aria-label={label}>
              <AdminSelect value={filters[k]} onChange={set(k)} options={[...options]} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-h-5 text-xs text-white/40">
          {!loading && !error && (
            <span>
              {shown.length} {shown.length === 1 ? 'refund' : 'refunds'}{returned && <> · <span className="text-white/70">{returned} returned</span></>}
              {!filtering && sales > 0 && ` · out of ${sales} paid ${sales === 1 ? 'sale' : 'sales'}`}
            </span>
          )}
          {filtering && (
            <button type="button" onClick={() => { setSearch(''); setFilters(NO_FILTERS); }} className="inline-flex items-center gap-1 text-purple-300 hover:text-purple-200 transition-colors">
              <X className="w-3 h-3" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <div className="p-4 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm">{error}</div>}
      {loading && !refunds.length ? (
        <div className="py-16 text-center text-white/30 text-sm">Reading sales from Gumroad…</div>
      ) : !shown.length ? (
        !error && <div className="py-16 text-center text-white/30 text-sm">{refunds.length ? 'No refunds match.' : 'No refunds yet.'}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/35">
                <SortHeader label="Refunded" k="date" sort={sort} onSort={setSort} bigFirst />
                <SortHeader label="Customer" k="customer" sort={sort} onSort={setSort} />
                <SortHeader label="Tool · Plan" k="tool" sort={sort} onSort={setSort} />
                <SortHeader label="Amount" k="amount" sort={sort} onSort={setSort} bigFirst />
                <SortHeader label="Type" k="type" sort={sort} onSort={setSort} />
                <SortHeader label="License key" k="key" sort={sort} onSort={setSort} />
                <th className="px-4 py-3 font-medium text-right">Gumroad</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="text-white/80">{day(r.refunded_at)}</p>
                    <p className="text-[10px] text-white/35 mt-0.5" title={r.exact ? undefined : 'Gumroad does not give the date of older refunds. This is the day this page first saw it.'}>
                      {!r.exact && r.refunded_at && 'first seen · '}bought {day(r.bought_at)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-white/80"><PersonLink email={r.email} /></p>
                    {r.name && <p className="text-[11px] text-white/35">{r.name}</p>}
                  </td>
                  <td className="px-4 py-3 text-white/70">{r.product}{r.plan && <span className="text-white/35"> · {r.plan}</span>}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-white/80">{refundAmount(r)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide whitespace-nowrap border ${REFUND_STYLE[r.kind]}`}>{REFUND_LABEL[r.kind]}</span>
                  </td>
                  <td className="px-4 py-3">
                    {r.license_key ? (
                      <div className="space-y-1">
                        <button type="button" onClick={() => copy(r.license_key!)} title="Copy key" className="flex items-center gap-1.5 font-mono text-xs whitespace-nowrap text-purple-300 hover:text-purple-200 transition-colors">
                          {r.license_key}
                          {copied === r.license_key ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 opacity-40" />}
                        </button>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${STATUS_STYLES[r.license_status ?? ''] ?? STATUS_STYLES.expired}`}>{(r.license_status ?? '').replace('_', ' ')}</span>
                      </div>
                    ) : <span className="text-xs text-white/35">No key</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a href={r.url} target="_blank" rel="noreferrer" title="Open this sale on Gumroad" aria-label="Open this sale on Gumroad" className="inline-flex p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"><ExternalLink className="w-3.5 h-3.5" /></a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}
