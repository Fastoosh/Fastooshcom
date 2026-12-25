// One page per person: click an email anywhere in the admin (Leads, Licenses,
// Inbox, visit list) and this panel opens with everything known about it —
// account, downloads, purchases, licenses + machines, messages, tool
// requests, reviews and visits, plus one timeline. Data: GET /admin/person.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X, Search, Mail, Copy, Check, Download, ShoppingBag, KeyRound, MessageSquare, Wrench, Star, Undo2,
  Globe, UserPlus, Monitor, Smartphone, Tablet, ExternalLink, Loader2, AlertCircle, Inbox as InboxIcon,
} from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { REFUND_LABEL, REFUND_STYLE, cash, refundAmount, type RefundInfo } from './licenseTable';
import { sourceLabel, type Attribution } from '../../utils/attribution';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;
const OPEN_EVENT = 'admin:open-person';

/** Opens the person panel for an email (from any admin screen). */
export function openPerson(email: string) {
  if (email) window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: email }));
}

/** An email that opens the person panel when clicked. */
export function PersonLink({ email, className = '' }: { email: string; className?: string }) {
  if (!email) return null;
  return (
    // A span, not a button: it often sits inside a row that is itself a button.
    <span
      role="button"
      tabIndex={0}
      title="Open everything about this person"
      onClick={e => { e.stopPropagation(); openPerson(email); }}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openPerson(email); } }}
      className={`text-start underline decoration-dotted decoration-white/25 underline-offset-2 hover:decoration-purple-300 hover:text-purple-200 transition-colors truncate max-w-full cursor-pointer ${className}`}
    >
      {email}
    </span>
  );
}

type Person = {
  email: string; name: string; country: string | null;
  account: { createdAt: string; lastSignInAt: string | null; confirmed: boolean } | null;
  firstSource: Attribution | null;
  downloads: { toolName: string; toolSlug: string; createdAt: string | null; verified: boolean }[] | null;
  purchases: { productName: string; variant: string; amount: number; refunded: boolean; createdAt: string; url: string;
    /** Missing until the server is updated. */
    refund?: (RefundInfo & { at: string | null; exact: boolean }) | null }[] | null;
  licenses: { licenseKey: string; productName: string; planTier: string; type: string; status: string; machineLimit: number; expiresAt: string | null; createdAt: string;
    machines: { name: string; os: string; appVersion: string; lastSeenAt: string; activatedAt: string }[] }[] | null;
  messages: { kvKey: string; type: string; createdAt: string | null; read: boolean; message: string; projectType: string; budget: string; toolName: string; inquiryType: string }[] | null;
  toolRequests: { kvKey: string; createdAt: string | null; read: boolean; automate: string; budget: string; timeline: string }[] | null;
  reviews: { toolName: string; rating: number; comment: string; createdAt: string; reply: string | null }[] | null;
  visits: { count: number; totalDuration: number;
    recent: { startedAt: string; source: string; device: string; country: string | null; duration: number; pages: string[] }[] } | null;
};

const headers = () => ({ Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': localStorage.getItem('admin_token') || '' });
const fmtDate = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtDateTime = (iso?: string | null) => iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDur = (s: number) => s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
const money = (n: number) => `$${n.toFixed(2).replace(/\.00$/, '')}`;
const flag = (cc?: string | null) => cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(ch => 127397 + ch.charCodeAt(0))) : '';

type TimelineItem = { at: string; icon: typeof Mail; color: string; text: string; sub?: string };

export function PersonPanel({ onOpenInbox }: { onOpenInbox: () => void }) {
  const [email, setEmail] = useState<string | null>(null);
  const [data, setData] = useState<Person | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookup, setLookup] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const open = (e: Event) => setEmail(String((e as CustomEvent).detail || '').trim().toLowerCase());
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  useEffect(() => {
    if (!email) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setEmail(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [email]);

  const load = useCallback(async (em: string) => {
    setLoading(true); setError(''); setData(null);
    try {
      const r = await fetch(`${API_BASE}/admin/person?email=${encodeURIComponent(em)}`, { headers: headers() });
      if (r.status === 404) throw new Error('Update the server (paste index.tsx) to see this panel.');
      const j = await r.json();
      if (!j.success) throw new Error(j.error || 'Could not load this person');
      setData(j.data);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (email) { setLookup(email); load(email); } }, [email, load]);

  const timeline = useMemo<TimelineItem[]>(() => {
    if (!data) return [];
    const t: TimelineItem[] = [];
    if (data.account) t.push({ at: data.account.createdAt, icon: UserPlus, color: 'text-sky-300', text: 'Created an account' });
    for (const d of data.downloads ?? []) if (d.createdAt) t.push({ at: d.createdAt, icon: Download, color: 'text-emerald-300', text: `Downloaded ${d.toolName}`, sub: d.verified ? undefined : 'email not confirmed' });
    for (const p of data.purchases ?? []) t.push({ at: p.createdAt, icon: ShoppingBag, color: 'text-amber-300', text: `Bought ${p.productName}${p.variant ? ` (${p.variant})` : ''} · ${money(p.amount)}`, sub: p.refunded && !p.refund ? 'refunded' : undefined });
    for (const p of data.purchases ?? []) if (p.refund?.at) t.push({ at: p.refund.at, icon: Undo2, color: 'text-red-300', text: `${REFUND_LABEL[p.refund.kind]}: ${p.productName} · ${refundAmount(p.refund)}`, sub: p.refund.exact ? undefined : 'date first seen' });
    for (const l of data.licenses ?? []) t.push({ at: l.createdAt, icon: KeyRound, color: 'text-violet-300', text: `License: ${l.productName} ${l.planTier}`, sub: l.status !== 'active' ? l.status : undefined });
    for (const m of data.messages ?? []) if (m.createdAt) t.push({ at: m.createdAt, icon: MessageSquare, color: 'text-pink-300', text: m.type === 'contact' ? `Project enquiry${m.projectType ? `: ${m.projectType}` : ''}` : `Support${m.toolName ? `: ${m.toolName}` : ''}`, sub: m.message.slice(0, 90) });
    for (const r of data.toolRequests ?? []) if (r.createdAt) t.push({ at: r.createdAt, icon: Wrench, color: 'text-orange-300', text: 'Asked for a custom tool', sub: r.automate.slice(0, 90) });
    for (const r of data.reviews ?? []) t.push({ at: r.createdAt, icon: Star, color: 'text-yellow-300', text: `Reviewed ${r.toolName}: ${'★'.repeat(r.rating)}` });
    for (const v of data.visits?.recent ?? []) t.push({ at: v.startedAt, icon: Globe, color: 'text-white/50', text: `Visit from ${v.source} · ${v.pages.length} page${v.pages.length === 1 ? '' : 's'}`, sub: v.pages.slice(0, 4).join(' → ') });
    return t.filter(x => x.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [data]);

  // What they really paid: a full refund counts for nothing, a partial one for the rest.
  const spent = (data?.purchases ?? []).reduce((n, p) => n + (p.refunded ? 0 : p.amount - (p.refund?.kind === 'partial' ? p.refund.amount ?? 0 : 0)), 0);
  const orders = (data?.purchases ?? []).filter(p => p.amount > 0).length; // free downloads are not orders
  const refunds = (data?.purchases ?? []).flatMap(p => p.refund ? [{ ...p, refund: p.refund }] : []);
  const source = data?.firstSource ? sourceLabel(data.firstSource) : '';

  const copy = async () => {
    if (!data) return;
    try { await navigator.clipboard.writeText(data.email); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  return (
    <AnimatePresence>
      {email && (
        <>
          <motion.div key="bg" className="fixed inset-0 z-[80] bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEmail(null)} />
          <motion.aside
            key="panel" role="dialog" aria-label="Person"
            className="fixed inset-y-0 right-0 z-[81] w-full sm:w-[560px] bg-[#0c0b14] border-l border-white/10 overflow-y-auto"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.22 }}
          >
            {/* Look up another email */}
            <div className="sticky top-0 z-10 bg-[#0c0b14]/95 backdrop-blur border-b border-white/10 p-3 flex gap-2">
              <form className="flex-1 flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3"
                onSubmit={e => { e.preventDefault(); const v = lookup.trim().toLowerCase(); if (v) setEmail(v); }}>
                <Search className="w-4 h-4 text-white/30" />
                <input value={lookup} onChange={e => setLookup(e.target.value)} placeholder="Look up an email"
                  className="flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/30" />
              </form>
              <button onClick={() => setEmail(null)} className="p-2 rounded-lg text-white/50 hover:bg-white/10 hover:text-white" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-5 space-y-6">
              {loading && <div className="flex items-center gap-2 text-white/50 text-sm py-10 justify-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
              {error && <div className="flex items-start gap-2 text-red-300 text-sm bg-red-500/10 border border-red-500/20 rounded-lg p-3"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>}

              {data && (<>
                {/* Who */}
                <div>
                  <h2 className="text-xl font-bold text-white break-all">{data.name || data.email}</h2>
                  {data.name && <p className="text-white/50 text-sm break-all">{data.email}</p>}
                  <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
                    {data.country && <span className="px-2 py-1 rounded-md bg-white/5 text-white/60">{flag(data.country)} {data.country}</span>}
                    {data.account
                      ? <span className="px-2 py-1 rounded-md bg-sky-500/10 text-sky-300">Account since {fmtDate(data.account.createdAt)}</span>
                      : <span className="px-2 py-1 rounded-md bg-white/5 text-white/40">No account</span>}
                    {source && <span className="px-2 py-1 rounded-md bg-purple-500/10 text-purple-200">First came from: {source}</span>}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <a href={`mailto:${data.email}`} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold"><Mail className="w-4 h-4" /> Email</a>
                    <button onClick={copy} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-sm">
                      {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy email'}
                    </button>
                  </div>
                </div>

                {/* Numbers */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    ['Visits', data.visits ? String(data.visits.count) : '—', data.visits ? fmtDur(data.visits.totalDuration) + ' on site' : ''],
                    ['Downloads', data.downloads ? String(data.downloads.length) : '—', ''],
                    ['Spent', data.purchases ? money(spent) : '—', data.purchases ? `${orders} order${orders === 1 ? '' : 's'}${refunds.length ? ` · ${refunds.length} refund${refunds.length === 1 ? '' : 's'}` : ''}` : ''],
                    ['Licenses', data.licenses ? String(data.licenses.length) : '—', ''],
                    ['Messages', data.messages ? String(data.messages.length + (data.toolRequests?.length ?? 0)) : '—', ''],
                    ['Reviews', data.reviews ? String(data.reviews.length) : '—', ''],
                  ].map(([label, value, sub]) => (
                    <div key={label} className="rounded-lg bg-white/[0.03] border border-white/8 p-3">
                      <p className="text-[11px] text-white/40">{label}</p>
                      <p className="text-lg font-bold text-white">{value}</p>
                      {sub && <p className="text-[11px] text-white/35">{sub}</p>}
                    </div>
                  ))}
                </div>

                {/* Licenses */}
                {!!data.licenses?.length && (
                  <Section title="Licenses" icon={KeyRound}>
                    {data.licenses.map(l => (
                      <div key={l.licenseKey} className="rounded-lg bg-white/[0.03] border border-white/8 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-white font-medium">{l.productName} · <span className="capitalize">{l.planTier}</span> <span className="text-white/40 text-xs">({l.type})</span></span>
                          <span className={`text-xs px-2 py-0.5 rounded ${l.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>{l.status}</span>
                        </div>
                        <p className="font-mono text-xs text-purple-200/80 mt-1">{l.licenseKey}</p>
                        <p className="text-xs text-white/40 mt-1">Since {fmtDate(l.createdAt)}{l.expiresAt ? ` · renews/ends ${fmtDate(l.expiresAt)}` : ''} · {l.machines.length}/{l.machineLimit} machines</p>
                        {l.machines.map((m, i) => (
                          <p key={i} className="text-xs text-white/55 mt-1">💻 {m.name || 'Machine'}{m.os ? ` · ${m.os}` : ''}{m.appVersion ? ` · v${m.appVersion}` : ''} · last seen {fmtDate(m.lastSeenAt)}</p>
                        ))}
                      </div>
                    ))}
                  </Section>
                )}

                {/* Purchases */}
                {!!data.purchases?.length && (
                  <Section title="Purchases" icon={ShoppingBag}>
                    {data.purchases.map((p, i) => (
                      <a key={i} href={p.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/8 px-3 py-2 text-sm hover:bg-white/[0.06]">
                        <span className="text-white/80">{p.productName}{p.variant ? <span className="text-white/40"> · {p.variant}</span> : null}</span>
                        <span className="flex items-center gap-2 text-xs text-white/50">
                          <span className={p.refunded ? 'line-through text-red-300/70' : 'text-amber-200'}>{money(p.amount)}</span>{fmtDate(p.createdAt)}<ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ))}
                  </Section>
                )}

                {/* Refunds */}
                {refunds.length > 0 && (
                  <Section title="Refunds" icon={Undo2}>
                    {refunds.map((p, i) => (
                      <a key={i} href={p.url} target="_blank" rel="noreferrer" className="block rounded-lg bg-white/[0.03] border border-white/8 p-3 text-sm hover:bg-white/[0.06]">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-white/80">{p.productName}{p.variant ? <span className="text-white/40"> · {p.variant}</span> : null}</span>
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${REFUND_STYLE[p.refund.kind]}`}>{REFUND_LABEL[p.refund.kind]}</span>
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-xs text-white/50">
                          {cash(p.refund.amount, p.refund.currency)} returned of {cash(p.refund.paid, p.refund.currency)}{p.refund.at && <> · {p.refund.exact ? '' : 'first seen '}{fmtDate(p.refund.at)}</>}
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ))}
                  </Section>
                )}

                {/* Messages */}
                {!!(data.messages?.length || data.toolRequests?.length) && (
                  <Section title="Messages" icon={MessageSquare} action={<button onClick={() => { setEmail(null); onOpenInbox(); }} className="inline-flex items-center gap-1 text-xs text-purple-300 hover:text-purple-200"><InboxIcon className="w-3.5 h-3.5" /> Open Inbox</button>}>
                    {(data.messages ?? []).map(m => (
                      <div key={m.kvKey} className="rounded-lg bg-white/[0.03] border border-white/8 p-3 text-sm">
                        <p className="text-xs text-white/40 mb-1">{m.type === 'contact' ? 'Project enquiry' : 'Support'}{m.projectType ? ` · ${m.projectType}` : ''}{m.toolName ? ` · ${m.toolName}` : ''}{m.budget ? ` · ${m.budget}` : ''} · {fmtDateTime(m.createdAt)}{!m.read && <span className="ml-2 text-red-300">unread</span>}</p>
                        <p className="text-white/75 whitespace-pre-wrap">{m.message}</p>
                      </div>
                    ))}
                    {(data.toolRequests ?? []).map(r => (
                      <div key={r.kvKey} className="rounded-lg bg-white/[0.03] border border-white/8 p-3 text-sm">
                        <p className="text-xs text-white/40 mb-1">Custom tool request{r.budget ? ` · ${r.budget}` : ''}{r.timeline ? ` · ${r.timeline}` : ''} · {fmtDateTime(r.createdAt)}{!r.read && <span className="ml-2 text-red-300">unread</span>}</p>
                        <p className="text-white/75 whitespace-pre-wrap">{r.automate}</p>
                      </div>
                    ))}
                  </Section>
                )}

                {/* Reviews */}
                {!!data.reviews?.length && (
                  <Section title="Reviews" icon={Star}>
                    {data.reviews.map((r, i) => (
                      <div key={i} className="rounded-lg bg-white/[0.03] border border-white/8 p-3 text-sm">
                        <p className="text-xs text-white/40 mb-1">{r.toolName} · <span className="text-yellow-300">{'★'.repeat(r.rating)}</span> · {fmtDate(r.createdAt)}</p>
                        {r.comment && <p className="text-white/75">{r.comment}</p>}
                        {r.reply && <p className="text-xs text-white/45 mt-1">Your reply: {r.reply}</p>}
                      </div>
                    ))}
                  </Section>
                )}

                {/* Visits */}
                {!!data.visits?.recent.length && (
                  <Section title={`Visits (${data.visits.count})`} icon={Globe}>
                    {data.visits.recent.map((v, i) => {
                      const Dev = v.device === 'mobile' ? Smartphone : v.device === 'tablet' ? Tablet : Monitor;
                      return (
                        <div key={i} className="rounded-lg bg-white/[0.03] border border-white/8 px-3 py-2 text-sm">
                          <p className="flex items-center gap-1.5 text-xs text-white/45"><Dev className="w-3.5 h-3.5" /> {fmtDateTime(v.startedAt)} · {v.source} {flag(v.country)} · {fmtDur(v.duration)}</p>
                          {v.pages.length > 0 && <p className="text-xs text-white/65 mt-1 break-words">{v.pages.join(' → ')}</p>}
                        </div>
                      );
                    })}
                    {data.visits.count > data.visits.recent.length && <p className="text-xs text-white/35">Showing the newest {data.visits.recent.length}.</p>}
                  </Section>
                )}
                {data.visits && data.visits.count === 0 && (
                  <p className="text-xs text-white/35">No visits linked to this email. Visits are linked only while someone is signed in.</p>
                )}

                {/* Timeline */}
                {timeline.length > 0 && (
                  <Section title="Timeline" icon={Check}>
                    <ol className="relative border-s border-white/10 ms-2 space-y-3">
                      {timeline.map((it, i) => (
                        <li key={i} className="ms-4">
                          <span className="absolute -start-[7px] mt-1 w-3 h-3 rounded-full bg-[#0c0b14] border border-white/20" />
                          <p className="flex items-center gap-1.5 text-sm text-white/80"><it.icon className={`w-3.5 h-3.5 shrink-0 ${it.color}`} />{it.text}</p>
                          <p className="text-[11px] text-white/35">{fmtDateTime(it.at)}{it.sub ? ` · ${it.sub}` : ''}</p>
                        </li>
                      ))}
                    </ol>
                  </Section>
                )}

                {/* Parts that couldn't load */}
                {(['downloads', 'purchases', 'licenses', 'messages', 'visits'] as const).filter(k => data[k] === null).length > 0 && (
                  <p className="text-xs text-amber-300/70">Could not load: {(['downloads', 'purchases', 'licenses', 'messages', 'visits'] as const).filter(k => data[k] === null).join(', ')}.</p>
                )}
              </>)}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Section({ title, icon: Icon, action, children }: { title: string; icon: typeof Mail; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80"><Icon className="w-4 h-4 text-white/40" />{title}</h3>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
