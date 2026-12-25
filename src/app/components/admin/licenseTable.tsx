// Pieces shared by the license table and the refunds table.
import { ChevronDown, ChevronUp } from 'lucide-react';

export type Sort<K extends string> = { key: K; dir: 1 | -1 };

/** Clickable column title: first click sorts, second click reverses. */
export function SortHeader<K extends string>({ label, k, sort, onSort, bigFirst = false }: {
  label: string; k: K; sort: Sort<K>; onSort: (s: Sort<K>) => void;
  /** Dates and amounts start with the biggest, names with A. */
  bigFirst?: boolean;
}) {
  const on = sort.key === k;
  const Arrow = on && sort.dir === 1 ? ChevronUp : ChevronDown;
  return (
    <th className="px-4 py-3 font-medium" aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort({ key: k, dir: on ? (sort.dir === 1 ? -1 : 1) : bigFirst ? -1 : 1 })}
        className={`inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider whitespace-nowrap transition-colors hover:text-white/80 ${on ? 'text-white/70' : ''}`}>
        {label}
        <Arrow className={`w-3 h-3 ${on ? '' : 'opacity-0'}`} />
      </button>
    </th>
  );
}

/** "All …" plus every value given (and the chosen one, if it's no longer there). */
export function choices(all: string, values: string[], chosen: string) {
  const found = new Set(values.filter(Boolean));
  if (chosen !== 'all') found.add(chosen);
  return [{ value: 'all', label: all }, ...[...found].sort().map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))];
}

export const DATE_CHOICES = [
  { value: 'all', label: 'Any date' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last 12 months' },
];

export const STATUS_STYLES: Record<string, string> = {
  active:   'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  revoked:  'bg-red-500/15 text-red-300 border-red-500/25',
  expired:  'bg-white/8 text-white/40 border-white/15',
  past_due: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
};

// ── Refunds ──────────────────────────────────────────────────────────────────
export type RefundKind = 'full' | 'partial' | 'dispute' | 'dispute_won';
export interface RefundInfo { kind: RefundKind; paid: number | null; amount: number | null; currency: string }

export const REFUND_LABEL: Record<RefundKind, string> = {
  full: 'Full refund', partial: 'Partial refund', dispute: 'Dispute', dispute_won: 'Dispute won',
};
export const REFUND_STYLE: Record<RefundKind, string> = {
  full: STATUS_STYLES.revoked, partial: STATUS_STYLES.past_due, dispute: STATUS_STYLES.revoked, dispute_won: STATUS_STYLES.active,
};

export const cash = (n: number | null, currency: string) => (n === null ? '?' : `${currency}${n.toFixed(2).replace(/\.00$/, '')}`);

/** "$5 of $10", or just "$10" when all of it went back. */
export const refundAmount = (r: RefundInfo) =>
  r.kind === 'full' ? cash(r.amount, r.currency) : `${cash(r.amount, r.currency)} of ${cash(r.paid, r.currency)}`;
