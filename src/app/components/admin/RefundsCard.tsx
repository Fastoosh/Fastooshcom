import { useCallback, useEffect, useState } from 'react';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../ui/button';
import { BellRing, Check, RefreshCw } from 'lucide-react';

interface RefundCheck {
  at: string;
  trigger: 'weekly' | 'manual';
  ok: boolean;
  error: string | null;
  checked: number;
  cancelled: { email: string; reason: string }[];
  partial: number;
  kept: number;
  notFound: number;
}
interface RefundStatus {
  last: RefundCheck | null;
  messagesOn: boolean | null;
  messagesError: string | null;
  weeklyReady: boolean;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Refunds: what the last check found, a fresh check on demand, and Gumroad's refund messages. */
export function RefundsCard({ apiBase, headers, onChecked }: {
  apiBase: string;
  headers: () => Record<string, string>;
  /** After a check that finished: was any key cancelled? */
  onChecked: (cancelled: boolean) => void;
}) {
  const [status, setStatus] = useState<RefundStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'check' | 'messages' | null>(null);

  const call = useCallback(async (path: string, method: 'GET' | 'POST') => {
    const res = await fetch(`${apiBase}/admin/refunds/${path}`, { method, headers: headers(), cache: 'no-store' });
    const json = await res.json().catch(() => null);
    if (!json?.success) throw Object.assign(new Error(json?.error || (res.status === 404 ? 'The server needs its update before refunds can be checked here.' : 'Something went wrong. Try again.')), { data: json?.data });
    return json.data;
  }, [apiBase, headers]);

  useEffect(() => {
    let alive = true;
    call('status', 'GET').then(d => alive && setStatus(d)).catch(e => alive && setError(e.message));
    return () => { alive = false; };
  }, [call]);

  const check = async () => {
    setBusy('check'); setError('');
    try {
      const last: RefundCheck = await call('check', 'POST');
      setStatus(s => s && { ...s, last });
      onChecked(last.cancelled.length > 0);
    } catch (e: any) {
      if (e.data) { setStatus(s => s && { ...s, last: e.data }); if (e.data.cancelled?.length) onChecked(true); }
      else setError(e.message);
    } finally { setBusy(null); }
  };

  const turnOn = async () => {
    setBusy('messages'); setError('');
    try {
      const d = await call('messages', 'POST');
      setStatus(s => s && { ...s, messagesOn: d.messagesOn, messagesError: null });
    } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };

  const last = status?.last;
  const late = !!last && Date.now() - Date.parse(last.at) > 8 * 86400000;

  return (
    <GlassCard className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="text-lg font-semibold text-white">Refund check</h3>
          <p className="text-white/40 text-sm mt-0.5">
            A full refund or a payment dispute on Gumroad cancels the key and emails the buyer. A partial refund keeps it working.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status?.messagesOn === false && (
            <Button onClick={turnOn} disabled={!!busy} className="cursor-pointer bg-violet-600 hover:bg-violet-500 text-white">
              <BellRing className="w-4 h-4 mr-1.5" /> {busy === 'messages' ? 'Turning on…' : 'Turn on refund messages'}
            </Button>
          )}
          <Button onClick={check} disabled={!!busy || !status} variant="outline" className="cursor-pointer bg-white/5 border-white/15 text-white/70 hover:bg-white/10">
            <RefreshCw className={`w-4 h-4 mr-1.5 ${busy === 'check' ? 'animate-spin' : ''}`} /> {busy === 'check' ? 'Checking Gumroad…' : 'Check refunds now'}
          </Button>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-sm text-white/60" aria-live="polite">
        {error && <p className="text-red-300">{error}</p>}
        {status && !last && <p>No check yet.</p>}
        {last && (
          <p>
            <span className="text-white/80">Last check:</span> {new Date(last.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} ({last.trigger === 'weekly' ? 'weekly' : 'by hand'})
          </p>
        )}
        {last?.ok && (
          <p>
            {count(last.checked, 'sale checked', 'sales checked')}, {last.cancelled.length ? count(last.cancelled.length, 'key cancelled', 'keys cancelled') : 'no key to cancel'}
            {last.partial > 0 && <>, {count(last.partial, 'partial refund', 'partial refunds')} (key kept)</>}
            {last.kept > 0 && <>, {count(last.kept, 'refunded key', 'refunded keys')} you turned back on</>}.
          </p>
        )}
        {last?.cancelled.map((x, i) => <p key={i} className="text-amber-300 break-all">Cancelled: {x.email || 'no email'} ({x.reason})</p>)}
        {last && !last.ok && <p className="text-red-300">The check did not finish: {last.error}</p>}
        {!!last?.notFound && <p className="text-amber-300">{count(last.notFound, 'sale was', 'sales were')} not found on Gumroad, so not checked.</p>}
        {status && !status.weeklyReady && <p className="text-amber-300">The weekly check is off: CRON_SECRET is not set in Supabase.</p>}
        {status?.weeklyReady && late && <p className="text-amber-300">The weekly check is late. Check by hand, then look at the cron jobs in Vercel.</p>}
        {status?.messagesOn && <p className="flex items-center gap-1.5 text-emerald-300"><Check className="w-4 h-4 shrink-0" /> Gumroad tells us about refunds as they happen.</p>}
        {status?.messagesOn === false && <p>Gumroad doesn’t send refunds yet, so only the weekly check finds them.</p>}
        {status?.messagesError && <p className="text-amber-300">Refund messages: {status.messagesError}</p>}
      </div>
    </GlassCard>
  );
}
