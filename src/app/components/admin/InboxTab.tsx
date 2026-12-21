import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2, Circle, ChevronUp, ChevronDown, Clock, Tag, Wrench, Calendar, Mail, ExternalLink,
  CheckCheck, Trash2, DollarSign, Package, MessageSquare, Zap, StickyNote, Inbox, Search, RefreshCw,
  Briefcase, LifeBuoy,
} from 'lucide-react';
import { GlassCard } from '../shared/GlassCard';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { LeadJourney, LeadSourceBadge } from './LeadJourney';
import { sourceLabel, type Attribution } from '../../utils/attribution';
import { PersonLink } from './PersonPanel';
import { downloadCSV } from './adminShared';
import { Download } from 'lucide-react';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

/** sessionStorage: a filter to open the inbox with (set by the dashboard cards). */
export const INBOX_FILTER_KEY = 'fastoosh_inbox_filter';

function getAuthHeaders() {
  const token = localStorage.getItem('admin_token');
  return {
    'Authorization': `Bearer ${publicAnonKey}`,
    'X-Admin-Token': token || '',
  };
}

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

export interface Message {
  kvKey: string;
  id: string;
  type: 'contact' | 'support';
  name: string;
  email: string;
  message: string;
  projectType?: string;
  timeline?: string;
  budget?: string;
  toolName?: string;
  inquiryType?: string;
  attribution?: Attribution | null;
  read: boolean;
  createdAt: string;
}

export interface ToolRequest {
  kvKey:       string;
  id:          string;
  name:        string;
  email:       string;
  softwares:   string[];
  workflow:    string;
  automate:    string;
  timeline:    string;
  budget:      string;
  notes:       string;
  submittedAt: string;
  read:        boolean;
}


// ── Message card ───────────────────────────────────────────────────────────────

interface MessageCardProps {
  msg:         Message;
  expanded:    boolean;
  onExpand:    () => void;
  onMarkRead:  (kvKey: string) => void;
  onDelete:    (kvKey: string) => void;
  marking:     boolean;
}

function MessageCard({ msg, expanded, onExpand, onMarkRead, onDelete, marking }: MessageCardProps) {
  const isContact = msg.type === 'contact';
  return (
    <motion.div
      layout
      className={`rounded-2xl border transition-all ${
        msg.read
          ? 'border-white/8 bg-white/2'
          : 'border-purple-500/25 bg-purple-500/5'
      }`}
    >
      {/* Header row */}
      <button
        onClick={onExpand}
        className="w-full flex items-start gap-3 p-4 text-left hover:bg-white/3 transition-colors rounded-2xl"
      >
        {/* Unread dot */}
        <div className="mt-1.5 flex-shrink-0">
          {msg.read
            ? <CheckCircle2 className="w-4 h-4 text-white/20" />
            : <Circle className="w-4 h-4 text-purple-400 fill-purple-400" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-white font-semibold text-sm">{msg.name}</span>
            <span className="text-white/35 text-xs"><PersonLink email={msg.email} /></span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
              isContact
                ? 'bg-blue-500/15 text-blue-400'
                : 'bg-orange-500/15 text-orange-400'
            }`}>
              {isContact ? 'Enquiry' : 'Support'}
            </span>
            {isContact && msg.attribution && <LeadSourceBadge a={msg.attribution} />}
            {isContact && msg.projectType && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/5 text-white/40">
                {msg.projectType}
              </span>
            )}
            {!isContact && msg.toolName && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-white/5 text-white/40">
                {msg.toolName}
              </span>
            )}
          </div>
          <p className="text-white/50 text-xs mt-0.5 truncate">{msg.message}</p>
        </div>

        <div className="flex-shrink-0 flex items-center gap-2">
          <span className="text-white/25 text-xs">{relativeTime(msg.createdAt)}</span>
          {expanded
            ? <ChevronUp className="w-3.5 h-3.5 text-white/30" />
            : <ChevronDown className="w-3.5 h-3.5 text-white/30" />}
        </div>
      </button>

      {/* Expanded body */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-white/8 pt-3">
              {/* Extra meta */}
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                {msg.timeline && (
                  <span className="text-white/40">
                    <Clock className="w-3 h-3 inline mr-1" />Timeline: <strong className="text-white/60">{msg.timeline}</strong>
                  </span>
                )}
                {msg.budget && (
                  <span className="text-white/40">
                    <Tag className="w-3 h-3 inline mr-1" />Budget: <strong className="text-white/60">{msg.budget}</strong>
                  </span>
                )}
                {msg.inquiryType && (
                  <span className="text-white/40">
                    <Wrench className="w-3 h-3 inline mr-1" />Type: <strong className="text-white/60">{msg.inquiryType}</strong>
                  </span>
                )}
                <span className="text-white/40">
                  <Calendar className="w-3 h-3 inline mr-1" />{shortDate(msg.createdAt)}
                </span>
              </div>

              {isContact && (
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/8">
                  <LeadJourney a={msg.attribution} />
                </div>
              )}

              {/* Full message */}
              <div className="p-3 rounded-xl bg-white/4 border border-white/8">
                <p className="text-white/75 text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
              </div>

              {/* Actions — Reply · Mark read · Delete always visible */}
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={`mailto:${msg.email}?subject=Re: Your message to Fastoosh`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/25 text-purple-300 hover:bg-purple-500/25 transition-all text-xs font-medium"
                >
                  <Mail className="w-3 h-3" />Reply
                  <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                </a>

                <button
                  onClick={() => { if (!msg.read) onMarkRead(msg.kvKey); }}
                  disabled={marking || msg.read}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all text-xs font-medium ${
                    msg.read
                      ? 'bg-white/4 border-white/10 text-white/25 cursor-default'
                      : 'bg-green-500/15 border-green-500/25 text-green-400 hover:bg-green-500/25 disabled:opacity-50'
                  }`}
                >
                  <CheckCheck className="w-3 h-3" />
                  {msg.read ? 'Read' : 'Mark read'}
                </button>

                <button
                  onClick={() => onDelete(msg.kvKey)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-xs font-medium"
                >
                  <Trash2 className="w-3 h-3" />Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Tool Request card (inline in messages view) ─────────────────────────────────

function ToolRequestCard({
  req,
  expanded,
  onExpand,
  onDelete,
  onMarkRead,
}: {
  req:        ToolRequest;
  expanded:   boolean;
  onExpand:   () => void;
  onDelete:   (id: string) => void;
  onMarkRead: (kvKey: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete request from ${req.name}?`)) return;
    setDeleting(true);
    try {
      await fetch(`${API_BASE}/admin/tool-requests/${req.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      onDelete(req.id);
    } catch (err) {
      console.error('[InboxTab] tool-request delete error', err);
      setDeleting(false);
    }
  };

  const handleExpand = () => {
    onExpand();
  };

  return (
    <motion.div
      layout
      className={`rounded-2xl border transition-all ${
        !req.read
          ? 'border-purple-500/40 bg-purple-500/[0.07]'
          : 'border-purple-500/20 bg-purple-500/[0.04]'
      }`}
    >
      {/* Header row — expand area + independent mark-read button */}
      <div className="flex items-start gap-3 p-4">
        {/* Wrench icon + unread dot */}
        <div className="mt-1 flex-shrink-0 w-5 h-5 flex items-center justify-center relative">
          <Wrench className="w-4 h-4 text-purple-400" />
          {!req.read && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-purple-400 ring-1 ring-black" />
          )}
        </div>

        {/* Main clickable expand area */}
        <button
          onClick={handleExpand}
          className="flex-1 min-w-0 text-left hover:opacity-80 transition-opacity"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-sm ${!req.read ? 'text-white font-bold' : 'text-white font-semibold'}`}>{req.name}</span>
            <span className="text-white/35 text-xs"><PersonLink email={req.email} /></span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-purple-500/15 text-purple-400">
              Tool Request
            </span>
            {req.budget && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">
                {req.budget}
              </span>
            )}
            {req.timeline && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400">
                {req.timeline}
              </span>
            )}
          </div>
          <p className="text-white/50 text-xs mt-0.5 truncate">{req.workflow}</p>
        </button>

        {/* Right-side controls */}
        <div className="flex-shrink-0 flex items-center gap-2">
          {/* Mark read button — only shown while unread */}
          {!req.read && req.kvKey && (
            <button
              onClick={(e) => { e.stopPropagation(); onMarkRead(req.kvKey); }}
              title="Mark as read"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-green-500/15 border border-green-500/25 text-green-400 hover:bg-green-500/25 transition-all text-[11px] font-medium"
            >
              <CheckCheck className="w-3 h-3" />
              <span className="hidden sm:inline">Mark read</span>
            </button>
          )}
          <button
            onClick={handleExpand}
            className="flex items-center gap-1 text-white/25 hover:text-white/50 transition-colors"
          >
            <span className="text-xs">{relativeTime(req.submittedAt)}</span>
            {expanded
              ? <ChevronUp   className="w-3.5 h-3.5" />
              : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded body */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-white/8 pt-3">

              {/* Meta */}
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                {req.budget && (
                  <span className="text-white/40">
                    <DollarSign className="w-3 h-3 inline mr-1" />Budget: <strong className="text-white/60">{req.budget}</strong>
                  </span>
                )}
                {req.timeline && (
                  <span className="text-white/40">
                    <Clock className="w-3 h-3 inline mr-1" />Timeline: <strong className="text-white/60">{req.timeline}</strong>
                  </span>
                )}
                <span className="text-white/40">
                  <Calendar className="w-3 h-3 inline mr-1" />{shortDate(req.submittedAt)}
                </span>
              </div>

              {/* Softwares */}
              {req.softwares?.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-white/25 font-medium mb-1.5 flex items-center gap-1">
                    <Package className="w-3 h-3" /> Software
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {req.softwares.map(sw => (
                      <span key={sw} className="px-2 py-0.5 rounded-md text-[10px] bg-white/5 border border-white/10 text-white/55">{sw}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Workflow */}
              <div>
                <p className="text-[10px] uppercase tracking-widest text-white/25 font-medium mb-1.5 flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" /> Current workflow
                </p>
                <div className="p-3 rounded-xl bg-white/4 border-l-2 border-purple-500/40 border border-white/6">
                  <p className="text-white/75 text-sm leading-relaxed whitespace-pre-wrap">{req.workflow}</p>
                </div>
              </div>

              {/* What it should do */}
              <div>
                <p className="text-[10px] uppercase tracking-widest text-white/25 font-medium mb-1.5 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> What the tool should do
                </p>
                <div className="p-3 rounded-xl bg-white/4 border-l-2 border-indigo-500/40 border border-white/6">
                  <p className="text-white/75 text-sm leading-relaxed whitespace-pre-wrap">{req.automate}</p>
                </div>
              </div>

              {/* Notes */}
              {req.notes && (
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-white/25 font-medium mb-1.5 flex items-center gap-1">
                    <StickyNote className="w-3 h-3" /> Additional notes
                  </p>
                  <div className="p-3 rounded-xl bg-white/4 border border-white/6">
                    <p className="text-white/60 text-sm leading-relaxed whitespace-pre-wrap">{req.notes}</p>
                  </div>
                </div>
              )}

              {/* Actions — Reply · Mark read · Delete always visible */}
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={`mailto:${req.email}?subject=Re: Your custom tool request — Fastoosh`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/25 text-purple-300 hover:bg-purple-500/25 transition-all text-xs font-medium"
                >
                  <Mail className="w-3 h-3" />Reply
                  <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                </a>
                <button
                  onClick={() => { if (!req.read && req.kvKey) onMarkRead(req.kvKey); }}
                  disabled={req.read}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all text-xs font-medium ${
                    req.read
                      ? 'bg-white/4 border-white/10 text-white/25 cursor-default'
                      : 'bg-green-500/15 border-green-500/25 text-green-400 hover:bg-green-500/25'
                  }`}
                >
                  <CheckCheck className="w-3 h-3" />
                  {req.read ? 'Read' : 'Mark read'}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-xs font-medium disabled:opacity-40"
                >
                  <Trash2 className="w-3 h-3" />Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────


// ── Inbox ──────────────────────────────────────────────────────────────────────

export type InboxFilter = 'all' | 'unread' | 'contact' | 'support' | 'tool-request';

const FILTERS: { key: InboxFilter; label: string; icon: React.ReactNode }[] = [
  { key: 'all',          label: 'All',               icon: <Inbox className="w-3.5 h-3.5" /> },
  { key: 'unread',       label: 'Unread',            icon: <Circle className="w-3 h-3" /> },
  { key: 'contact',      label: 'Project enquiries', icon: <Briefcase className="w-3.5 h-3.5" /> },
  { key: 'support',      label: 'Support',           icon: <LifeBuoy className="w-3.5 h-3.5" /> },
  { key: 'tool-request', label: 'Tool requests',     icon: <Wrench className="w-3.5 h-3.5" /> },
];

type Item =
  | { kind: 'msg'; key: string; date: number; read: boolean; data: Message }
  | { kind: 'tr';  key: string; date: number; read: boolean; data: ToolRequest };

/** Unread messages + tool requests, for the menu badge. */
export async function fetchInboxUnread(): Promise<number | null> {
  try {
    const [m, t] = await Promise.all([
      fetch(`${API_BASE}/admin/messages`,      { headers: getAuthHeaders() }).then(r => r.json()),
      fetch(`${API_BASE}/admin/tool-requests`, { headers: getAuthHeaders() }).then(r => r.json()),
    ]);
    if (!m?.success && !t?.success) return null;
    return (m?.data || []).filter((x: Message) => !x.read).length
         + (t?.data || []).filter((x: ToolRequest) => !x.read).length;
  } catch { return null; }
}

export function InboxTab({ onUnreadChange }: { onUnreadChange?: (n: number) => void }) {
  const [messages,     setMessages]     = useState<Message[]>([]);
  const [toolRequests, setToolRequests] = useState<ToolRequest[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [filter, setFilter] = useState<InboxFilter>(() => {
    try {
      const f = sessionStorage.getItem(INBOX_FILTER_KEY) as InboxFilter | null;
      sessionStorage.removeItem(INBOX_FILTER_KEY);
      return f && FILTERS.some(x => x.key === f) ? f : 'all';
    } catch { return 'all'; }
  });
  const [query,    setQuery]    = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [marking,  setMarking]  = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [m, t] = await Promise.all([
        fetch(`${API_BASE}/admin/messages`,      { headers: getAuthHeaders() }).then(r => r.json()).catch(() => null),
        fetch(`${API_BASE}/admin/tool-requests`, { headers: getAuthHeaders() }).then(r => r.json()).catch(() => null),
      ]);
      if (m?.success) setMessages(m.data || []);
      if (t?.success) setToolRequests(t.data || []);
      if (!m?.success && !t?.success) setError('Could not load the inbox. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load, then check for new messages every 30 s while the page is visible.
  useEffect(() => {
    load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(true); }, 30000);
    return () => clearInterval(id);
  }, [load]);

  const unread = messages.filter(m => !m.read).length + toolRequests.filter(r => !r.read).length;
  useEffect(() => { if (!loading) onUnreadChange?.(unread); }, [unread, loading, onUnreadChange]);

  const counts: Record<InboxFilter, number> = {
    all:            messages.length + toolRequests.length,
    unread,
    contact:        messages.filter(m => m.type === 'contact').length,
    support:        messages.filter(m => m.type !== 'contact').length,
    'tool-request': toolRequests.length,
  };
  const unreadOf: Partial<Record<InboxFilter, number>> = {
    contact:        messages.filter(m => m.type === 'contact' && !m.read).length,
    support:        messages.filter(m => m.type !== 'contact' && !m.read).length,
    'tool-request': toolRequests.filter(r => !r.read).length,
  };

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const has = (...v: (string | undefined | null | string[])[]) =>
      !q || v.some(x => (Array.isArray(x) ? x.join(' ') : x || '').toLowerCase().includes(q));
    const all: Item[] = [
      ...messages.map(m => ({ kind: 'msg' as const, key: m.kvKey || m.id, date: Date.parse(m.createdAt) || 0, read: m.read, data: m })),
      ...toolRequests.map(r => ({ kind: 'tr' as const, key: r.id, date: Date.parse(r.submittedAt) || 0, read: r.read, data: r })),
    ];
    return all
      .filter(it => {
        if (filter === 'unread')       return !it.read;
        if (filter === 'contact')      return it.kind === 'msg' && it.data.type === 'contact';
        if (filter === 'support')      return it.kind === 'msg' && it.data.type !== 'contact';
        if (filter === 'tool-request') return it.kind === 'tr';
        return true;
      })
      .filter(it => it.kind === 'msg'
        ? has(it.data.name, it.data.email, it.data.message, it.data.projectType, it.data.toolName)
        : has(it.data.name, it.data.email, it.data.workflow, it.data.automate, it.data.notes, it.data.softwares))
      .sort((a, b) => b.date - a.date);
  }, [messages, toolRequests, filter, query]);

  // The messages shown (current filter and search) as a CSV file.
  const exportItems = () => downloadCSV('inbox',
    ['Date', 'Type', 'Name', 'Email', 'Read', 'Project type / tool', 'Budget', 'Timeline', 'Message', 'Came from'],
    items.map(it => it.kind === 'msg'
      ? [it.data.createdAt, it.data.type === 'contact' ? 'Project enquiry' : 'Support', it.data.name, it.data.email, it.read ? 'yes' : 'no',
         it.data.type === 'contact' ? it.data.projectType : [it.data.toolName, it.data.inquiryType].filter(Boolean).join(' · '),
         it.data.budget, it.data.timeline, it.data.message, sourceLabel(it.data.attribution)]
      : [it.data.submittedAt, 'Tool request', it.data.name, it.data.email, it.read ? 'yes' : 'no', (it.data.softwares || []).join(', '),
         it.data.budget, it.data.timeline, [it.data.workflow, it.data.automate, it.data.notes].filter(Boolean).join('\n\n'), '']));

  // ── Actions ──────────────────────────────────────────────────────────────────
  const markRead = useCallback(async (kvKey: string) => {
    setMarking(kvKey);
    try {
      const res = await fetch(`${API_BASE}/admin/messages/mark-read`, {
        method: 'PUT',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ kvKey }),
      });
      if (!res.ok) throw new Error('mark-read failed');
      setMessages(prev => prev.map(m => m.kvKey === kvKey ? { ...m, read: true } : m));
    } catch (err) {
      console.error('[InboxTab] mark-read error:', err);
      alert('Could not mark the message as read. Please try again.');
    }
    setMarking(null);
  }, []);

  const markToolRequestRead = useCallback(async (kvKey: string) => {
    try {
      const res = await fetch(`${API_BASE}/admin/tool-requests/mark-read`, {
        method: 'PUT',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ kvKey }),
      });
      if (!res.ok) throw new Error('mark-read failed');
      setToolRequests(prev => prev.map(r => r.kvKey === kvKey ? { ...r, read: true } : r));
    } catch (err) {
      console.error('[InboxTab] tool-request mark-read error:', err);
      alert('Could not mark the request as read. Please try again.');
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        fetch(`${API_BASE}/admin/messages/mark-read`, {
          method: 'PUT', headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ markAll: true }),
        }),
        fetch(`${API_BASE}/admin/tool-requests/mark-read`, {
          method: 'PUT', headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ markAll: true }),
        }),
      ]);
      if (!a.ok || !b.ok) throw new Error('mark-all failed');
      setMessages(prev => prev.map(m => ({ ...m, read: true })));
      setToolRequests(prev => prev.map(r => ({ ...r, read: true })));
    } catch (err) {
      console.error('[InboxTab] mark-all-read error:', err);
      alert('Could not mark everything as read. Please try again.');
    }
  }, []);

  const deleteMessage = useCallback(async (kvKey: string) => {
    try {
      await fetch(`${API_BASE}/admin/messages/delete`, {
        method: 'DELETE',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ kvKey }),
      });
      setMessages(prev => prev.filter(m => m.kvKey !== kvKey));
      setExpanded(e => (e === kvKey ? null : e));
    } catch (err) {
      console.error('[InboxTab] delete error:', err);
    }
  }, []);

  const deleteToolRequest = useCallback((id: string) => {
    setToolRequests(prev => prev.filter(r => r.id !== id));
    setExpanded(e => (e === id ? null : e));
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────────
  const empty = {
    all:            ['No messages yet', 'Project enquiries, support messages and tool requests will appear here.'],
    unread:         ['All caught up!', 'No unread messages.'],
    contact:        ['No project enquiries yet', 'Messages from the contact form on the Work with us page will appear here.'],
    support:        ['No support messages yet', 'Messages from the tool support form will appear here.'],
    'tool-request': ['No tool requests yet', 'Requests from the "Request your custom tool" form will appear here.'],
  }[filter];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center">
            <Inbox className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              Inbox
              {unread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-bold">{unread} unread</span>
              )}
            </h2>
            <p className="text-white/35 text-xs">Project enquiries, support messages and tool requests, newest first.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportItems} disabled={!items.length} title="Download the messages shown as a CSV file"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 hover:text-white transition-all text-xs font-medium disabled:opacity-40">
            <Download className="w-3.5 h-3.5" />CSV
          </button>
          {unread > 0 && (
            <button onClick={markAllRead}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20 transition-all text-xs font-medium">
              <CheckCheck className="w-3.5 h-3.5" />Mark all read
            </button>
          )}
          <button onClick={() => load()} disabled={loading} title="Refresh"
            className="p-2 rounded-lg text-white/30 hover:text-white/70 hover:bg-white/5 disabled:opacity-40">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/8 flex-wrap" role="group" aria-label="Show">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => { setFilter(f.key); setExpanded(null); }} aria-pressed={filter === f.key}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f.key ? 'bg-purple-500/25 text-white' : 'text-white/40 hover:text-white/70'}`}>
              {f.icon}{f.label}
              <span className="text-white/30 tabular-nums">{counts[f.key]}</span>
              {!!unreadOf[f.key] && <span className="w-1.5 h-1.5 rounded-full bg-red-400" title={`${unreadOf[f.key]} unread`} />}
            </button>
          ))}
        </div>
        <label className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, email or text"
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/25 outline-none focus:border-purple-500/40" />
        </label>
      </div>

      <GlassCard className="p-5">
        {loading && items.length === 0 ? (
          <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />)}</div>
        ) : error ? (
          <p className="text-white/50 text-sm text-center py-10">{error}</p>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <Inbox className="w-12 h-12 text-white/10 mx-auto mb-3" />
            <p className="text-white/40 font-semibold">{query ? 'Nothing matches your search' : empty[0]}</p>
            {!query && <p className="text-white/20 text-sm mt-1">{empty[1]}</p>}
          </div>
        ) : (
          <div className="space-y-2">
            {items.map(it => it.kind === 'msg' ? (
              <MessageCard
                key={it.key}
                msg={it.data}
                expanded={expanded === it.data.kvKey}
                onExpand={() => setExpanded(expanded === it.data.kvKey ? null : it.data.kvKey)}
                onMarkRead={markRead}
                onDelete={deleteMessage}
                marking={marking === it.data.kvKey}
              />
            ) : (
              <ToolRequestCard
                key={it.key}
                req={it.data}
                expanded={expanded === it.data.id}
                onExpand={() => setExpanded(expanded === it.data.id ? null : it.data.id)}
                onDelete={deleteToolRequest}
                onMarkRead={markToolRequestRead}
              />
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
