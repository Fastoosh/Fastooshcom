import React, { useState, useEffect } from 'react';
import { GlassCard } from '../shared/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { AdminSelect } from './AdminSelect';
import { AIImproveModal } from './AIImproveModal';
import { ShowreelField } from './ShowreelField';
import {
  Save, Sparkles, ChevronDown, ChevronRight, Loader2, Plus, Trash2, X, CheckCircle2, AlertCircle, RotateCcw, Target, Clock, ArrowRight, Video, Calendar,
} from 'lucide-react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { DEFAULT_HOME_CONTENT, type HomeContent } from '../../utils/homeContent';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-e07959ec`;

type Section = 'showreel' | 'process' | 'turnaround' | 'cta';

const SECTIONS: Array<{ id: Section; label: string; icon: any; description: string; ai?: boolean }> = [
  { id: 'showreel',   label: 'Showreel',         icon: Video,      description: 'The film at the top of the page' },
  { id: 'process',    label: 'Process Steps',    icon: ArrowRight, description: 'Step-by-step workflow', ai: true },
  { id: 'turnaround', label: 'Turnaround Times', icon: Clock,      description: 'Delivery timeline & note', ai: true },
  { id: 'cta',        label: 'Contact sentence', icon: Target,     description: 'The sentence above the last button' },
];

// ── Improve state type ────────────────────────────────────────────────────────
type ImproveState = {
  fieldKey: string;
  fieldLabel: string;
  currentValue: string;
  onApply: (val: string) => void;
} | null;

const HOME_CONTEXT = { entityType: 'home' as const };

// ── Main component ─────────────────────────────────────────────────────────────
export function HomeTab({ onOpenPageText }: { onOpenPageText?: () => void }) {
  const [content, setContent] = useState<HomeContent>({ ...DEFAULT_HOME_CONTENT });
  const [loading, setLoading]  = useState(true);
  const [saving, setSaving]    = useState(false);
  const [openSection, setOpenSection]     = useState<Section | null>('showreel');
  const [generating, setGenerating]       = useState<Section | null>(null);
  const [aiInstruction, setAiInstruction] = useState('');
  const [improveMode, setImproveMode]     = useState(false);
  const [showAiOptions, setShowAiOptions] = useState(false);
  const [formMessage, setFormMessage]     = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [highlightedSections, setHighlightedSections] = useState<Set<Section>>(new Set());

  // Load on mount
  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    fetch(`${API_BASE}/home-content`, {
      headers: { Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': token || '' },
    })
      .then(r => r.json())
      .then(data => {
        if (data.data) setContent({ ...DEFAULT_HOME_CONTENT, ...data.data });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // ── Save ─────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    setFormMessage(null);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await fetch(`${API_BASE}/home-content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': token || '' },
        body: JSON.stringify(content),
      });
      const data = await res.json();
      if (data.success) {
        setFormMessage({ type: 'success', text: '✅ Home page content saved successfully!' });
      } else {
        setFormMessage({ type: 'error', text: data.error || 'Failed to save.' });
      }
    } catch (e) {
      setFormMessage({ type: 'error', text: `Error: ${e}` });
    }
    setSaving(false);
  };

  // ── AI Generate ──────────────────────────────────────────────────────────
  const handleGenerate = async (section: Section) => {
    setGenerating(section);
    setFormMessage(null);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await fetch(`${API_BASE}/admin/generate-home-content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': token || '' },
        body: JSON.stringify({ section, existingContent: content, instruction: aiInstruction, improveExisting: improveMode }),
      });
      const data = await res.json();
      if (!data.success) { setFormMessage({ type: 'error', text: data.error || 'Generation failed.' }); return; }

      setContent(prev => deepMerge(prev, data.data));

      setHighlightedSections(new Set([section]));
      setTimeout(() => setHighlightedSections(new Set()), 3500);

      setFormMessage({ type: 'success', text: `✨ ${SECTIONS.find(s => s.id === section)?.label} generated! Review and save.` });
      setOpenSection(section);
    } catch (e) {
      setFormMessage({ type: 'error', text: `Error: ${e}` });
    }
    setGenerating(null);
  };

  const hlCard = (id: Section) =>
    highlightedSections.has(id)
      ? 'ring-2 ring-purple-400/60 shadow-[0_0_20px_rgba(192,132,252,0.3)]'
      : '';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Home Page Content</h2>
          <p className="text-white/40 text-sm mt-0.5">Showreel, steps, times and availability. Titles and texts of the page are in{' '}
            <button type="button" onClick={onOpenPageText} className="text-purple-300 hover:underline">Page Text → Home</button>.
            Featured projects are chosen in Projects.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setContent(p => ({ ...p, ...DEFAULT_HOME_CONTENT }))}
            title="Reset to defaults"
            className="p-2 rounded-lg text-white/30 hover:text-white/60 hover:bg-white/5 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-purple-600 hover:bg-purple-500 text-white"
          >
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving…</> : <><Save className="w-4 h-4 mr-2" />Save all changes</>}
          </Button>
        </div>
      </div>

      {/* AI panel */}
      <GlassCard className="p-4 border-purple-500/20">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span className="text-white font-semibold text-sm">AI Content Generation</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowAiOptions(!showAiOptions)}
              className="text-xs text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1"
            >
              Options {showAiOptions ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
          </div>
        </div>
        {showAiOptions && (
          <div className="mt-3 space-y-2 pt-3 border-t border-white/10">
            <Input
              placeholder="Optional instruction… e.g. 'Make it more playful and youthful'"
              value={aiInstruction}
              onChange={e => setAiInstruction(e.target.value)}
              className="bg-white/5 border-white/10 text-white placeholder-white/25 text-xs h-8"
            />
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={improveMode}
                onChange={e => setImproveMode(e.target.checked)}
                className="accent-purple-500 rounded"
              />
              <span className="text-white/60 text-xs">Improve existing content (rewrite mode)</span>
            </label>
          </div>
        )}
        <p className="text-white/25 text-xs mt-2">
          Write the steps or the times with the ✨ button inside each card.
        </p>
      </GlassCard>

      {/* Message */}
      {formMessage && (
        <div className={`flex items-start gap-2 p-3 rounded-xl text-sm ${
          formMessage.type === 'success'
            ? 'bg-green-500/10 border border-green-500/20 text-green-300'
            : 'bg-red-500/10 border border-red-500/20 text-red-300'
        }`}>
          {formMessage.type === 'success'
            ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
            : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
          <span className="flex-1">{formMessage.text}</span>
          <button onClick={() => setFormMessage(null)}><X className="w-3.5 h-3.5 opacity-60 hover:opacity-100" /></button>
        </div>
      )}

      {/* Availability Calendar */}
      <AvailabilityCalendar />

      {/* Sections */}
      {SECTIONS.map(({ id, label, icon: Icon, description, ai }) => (
        <div key={id} className={`border border-white/10 rounded-2xl overflow-hidden transition-all duration-300 ${hlCard(id)}`}>
          {/* Section header — div instead of button to avoid nested-button error */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setOpenSection(openSection === id ? null : id)}
            onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setOpenSection(openSection === id ? null : id)}
            className="w-full flex items-center justify-between p-4 text-left hover:bg-white/5 transition-colors cursor-pointer group select-none"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-500/15 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm">{label}</p>
                <p className="text-white/35 text-xs">{description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {ai && <button
                onClick={e => { e.stopPropagation(); handleGenerate(id); }}
                disabled={generating !== null}
                title={`AI generate "${label}"`}
                className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-500/15 border border-purple-500/20 text-purple-400 text-xs hover:bg-purple-500/25 transition-all"
              >
                {generating === id
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Sparkles className="w-3 h-3" />}
                AI
              </button>}
              {openSection === id
                ? <ChevronDown className="w-4 h-4 text-white/40" />
                : <ChevronRight className="w-4 h-4 text-white/40" />}
            </div>
          </div>

          {/* Section content */}
          {openSection === id && (
            <div className="px-4 pb-5 border-t border-white/10 pt-4">
              {id === 'showreel'   && <ShowreelField value={content} onChange={patch => setContent(p => ({ ...p, ...patch }))} />}
              {id === 'process'    && <ProcessSection content={content} setContent={setContent} />}
              {id === 'turnaround' && <TurnaroundSection content={content} setContent={setContent} />}
              {id === 'cta'        && <CtaSection content={content} setContent={setContent} />}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Shared label ──────────────────────────────────────────────────────────────
function FieldLabel({ label, hint, onAI }: { label: string; hint?: string; onAI?: () => void }) {
  return (
    <div className="mb-1 flex items-center gap-1">
      <label className="text-white/60 text-xs font-medium">{label}</label>
      {hint && <span className="text-white/25 text-xs ml-1">{hint}</span>}
      {onAI && (
        <button
          type="button"
          onClick={onAI}
          title="AI Improve"
          className="ml-0.5 inline-flex items-center justify-center w-4 h-4 rounded text-purple-400/50 hover:text-purple-300 hover:bg-purple-500/15 transition-all"
        >
          <Sparkles className="w-2.5 h-2.5" />
        </button>
      )}
    </div>
  );
}

// ── Process ───────────────────────────────────────────────────────────────────
function ProcessSection({ content, setContent }: { content: HomeContent; setContent: any }) {
  const updateStep = (idx: number, key: string, val: string) =>
    setContent((p: HomeContent) => ({ ...p, processSteps: p.processSteps.map((s, i) => i === idx ? { ...s, [key]: val } : s) }));
  const addStep = () =>
    setContent((p: HomeContent) => ({ ...p, processSteps: [...p.processSteps, { number: String(p.processSteps.length + 1).padStart(2, '0'), title: '', description: '' }] }));
  const removeStep = (idx: number) =>
    setContent((p: HomeContent) => ({ ...p, processSteps: p.processSteps.filter((_, i) => i !== idx) }));
  const [activeImprove, setActiveImprove] = useState<ImproveState>(null);
  const ai = (fieldKey: string, fieldLabel: string, currentValue: string, onApply: (v: string) => void) =>
    setActiveImprove({ fieldKey, fieldLabel, currentValue, onApply });

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-white/40 text-xs font-semibold uppercase tracking-wider">Steps</p>
        {content.processSteps.map((step, idx) => (
          <div key={idx} className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/10">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              {step.number}
            </div>
            <Input value={step.number} onChange={e => updateStep(idx, 'number', e.target.value)} placeholder="01" className="bg-black/40 border-white/10 text-white w-14 text-sm" />
            <div className="flex-1 relative">
              <Input value={step.title} onChange={e => updateStep(idx, 'title', e.target.value)} placeholder="Discovery" className="bg-black/40 border-white/10 text-white text-sm w-full pr-7" />
              <button type="button" onClick={() => ai('processStepTitle', `Step ${idx + 1} Title`, step.title, v => updateStep(idx, 'title', v))} title="AI Improve" className="absolute right-2 top-1/2 -translate-y-1/2 text-purple-400/40 hover:text-purple-300 transition-colors">
                <Sparkles className="w-3 h-3" />
              </button>
            </div>
            <div className="flex-[2] relative">
              <Input value={step.description} onChange={e => updateStep(idx, 'description', e.target.value)} placeholder="Deep dive into your goals…" className="bg-black/40 border-white/10 text-white text-sm w-full pr-7" />
              <button type="button" onClick={() => ai('processStepDescription', `Step ${idx + 1} Description`, step.description, v => updateStep(idx, 'description', v))} title="AI Improve" className="absolute right-2 top-1/2 -translate-y-1/2 text-purple-400/40 hover:text-purple-300 transition-colors">
                <Sparkles className="w-3 h-3" />
              </button>
            </div>
            {content.processSteps.length > 1 && (
              <button onClick={() => removeStep(idx)} className="text-red-400/60 hover:text-red-400 transition-colors flex-shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      {content.processSteps.length < 8 && (
        <Button type="button" variant="outline" onClick={addStep} className="w-full border-dashed border-white/20 text-white/40 hover:text-white hover:border-purple-500/40">
          <Plus className="w-3.5 h-3.5 mr-1.5" />Add step
        </Button>
      )}
      {activeImprove && (
        <AIImproveModal fieldLabel={activeImprove.fieldLabel} fieldKey={activeImprove.fieldKey} currentValue={activeImprove.currentValue} context={HOME_CONTEXT} onApply={activeImprove.onApply} onClose={() => setActiveImprove(null)} />
      )}
    </div>
  );
}

// ── Turnaround ────────────────────────────────────────────────────────────────
function TurnaroundSection({ content, setContent }: { content: HomeContent; setContent: any }) {
  const set = (key: keyof HomeContent, val: string) => setContent((p: HomeContent) => ({ ...p, [key]: val }));
  const [activeImprove, setActiveImprove] = useState<ImproveState>(null);
  const ai = (fieldKey: string, fieldLabel: string, currentValue: string, onApply: (v: string) => void) =>
    setActiveImprove({ fieldKey, fieldLabel, currentValue, onApply });
  const updateRow = (idx: number, key: string, val: string) =>
    setContent((p: HomeContent) => ({ ...p, turnaroundRows: p.turnaroundRows.map((r, i) => i === idx ? { ...r, [key]: val } : r) }));
  const addRow = () =>
    setContent((p: HomeContent) => ({ ...p, turnaroundRows: [...p.turnaroundRows, { label: '', time: '' }] }));
  const removeRow = (idx: number) =>
    setContent((p: HomeContent) => ({ ...p, turnaroundRows: p.turnaroundRows.filter((_, i) => i !== idx) }));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-white/40 text-xs font-semibold uppercase tracking-wider">Timeline Rows</p>
        {content.turnaroundRows.map((row, idx) => (
          <div key={idx} className="flex items-center gap-3">
            <Input value={row.label} onChange={e => updateRow(idx, 'label', e.target.value)} placeholder="Short-form video" className="bg-white/5 border-white/10 text-white text-sm flex-1" />
            <Input value={row.time} onChange={e => updateRow(idx, 'time', e.target.value)} placeholder="1-2 weeks" className="bg-white/5 border-white/10 text-white text-sm w-32" />
            {content.turnaroundRows.length > 1 && (
              <button onClick={() => removeRow(idx)} className="text-red-400/60 hover:text-red-400 transition-colors flex-shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      {content.turnaroundRows.length < 8 && (
        <Button type="button" variant="outline" onClick={addRow} className="w-full border-dashed border-white/20 text-white/40 hover:text-white hover:border-purple-500/40">
          <Plus className="w-3.5 h-3.5 mr-1.5" />Add row
        </Button>
      )}
      <div>
        <FieldLabel label="Note below table" onAI={() => ai('turnaroundNote', 'Timeline Note', content.turnaroundNote, v => set('turnaroundNote', v))} />
        <Input value={content.turnaroundNote} onChange={e => set('turnaroundNote', e.target.value)} placeholder="Rush options available" className="bg-white/5 border-white/10 text-white" />
      </div>
      {activeImprove && (
        <AIImproveModal fieldLabel={activeImprove.fieldLabel} fieldKey={activeImprove.fieldKey} currentValue={activeImprove.currentValue} context={HOME_CONTEXT} onApply={activeImprove.onApply} onClose={() => setActiveImprove(null)} />
      )}
    </div>
  );
}

// ── CTA ───────────────────────────────────────────────────────────────────────
function CtaSection({ content, setContent }: { content: HomeContent; setContent: any }) {
  const set = (key: keyof HomeContent, val: string) => setContent((p: HomeContent) => ({ ...p, [key]: val }));
  const [activeImprove, setActiveImprove] = useState<ImproveState>(null);
  const ai = (fieldKey: string, fieldLabel: string, currentValue: string, onApply: (v: string) => void) =>
    setActiveImprove({ fieldKey, fieldLabel, currentValue, onApply });

  return (
    <div className="space-y-4">
      <div>
        <FieldLabel label="Sentence" onAI={() => ai('ctaSubtitle', 'Contact sentence', content.ctaSubtitle, v => set('ctaSubtitle', v))} />
        <Textarea value={content.ctaSubtitle} onChange={e => set('ctaSubtitle', e.target.value)} rows={2} className="bg-white/5 border-white/10 text-white resize-none" />
      </div>
      {activeImprove && (
        <AIImproveModal fieldLabel={activeImprove.fieldLabel} fieldKey={activeImprove.fieldKey} currentValue={activeImprove.currentValue} context={HOME_CONTEXT} onApply={activeImprove.onApply} onClose={() => setActiveImprove(null)} />
      )}
    </div>
  );
}

// ── Deep merge helper ─────────────────────────────────────────────────────────
function deepMerge(base: HomeContent, overrides: Partial<HomeContent>): HomeContent {
  const result = { ...base };
  for (const [key, val] of Object.entries(overrides)) {
    if (val !== undefined && val !== null && val !== '') {
      (result as any)[key] = val;
    }
  }
  return result;
}

// ── Availability Calendar ──────────────────────────────────────────────────────
function AvailabilityCalendar() {
  const [calendar, setCalendar] = useState<Record<string, { status: string; message: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({
    available: '',
    busy: '',
    booked: ''
  });

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  // Get current date info
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11

  useEffect(() => {
    loadCalendar();
  }, []);

  const loadCalendar = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      const res = await fetch(`${API_BASE}/availability-calendar`, {
        headers: { Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': token || '' },
      });
      const data = await res.json();
      if (data.success && data.data) {
        setCalendar(data.data.calendar || {});
        setCustomMessages(data.data.messages || {
          available: '',
          busy: '',
          booked: ''
        });
      }
    } catch (error) {
      console.error('Error loading availability calendar:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await fetch(`${API_BASE}/availability-calendar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}`, 'X-Admin-Token': token || '' },
        body: JSON.stringify({ calendar, messages: customMessages }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: '✅ Availability calendar saved!' });
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to save.' });
      }
    } catch (e) {
      setMessage({ type: 'error', text: `Error: ${e}` });
    } finally {
      setSaving(false);
    }
  };

  const toggleMonthStatus = (monthKey: string) => {
    setCalendar(prev => {
      const current = prev[monthKey]?.status || 'available';
      const nextStatus = current === 'available' ? 'busy' : current === 'busy' ? 'booked' : 'available';
      return {
        ...prev,
        [monthKey]: { status: nextStatus, message: customMessages[nextStatus] || '' }
      };
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-500/20 border-green-500/40 text-green-300';
      case 'busy': return 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300';
      case 'booked': return 'bg-red-500/20 border-red-500/40 text-red-300';
      default: return 'bg-white/5 border-white/10 text-white/40';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'available': return '✓';
      case 'busy': return '~';
      case 'booked': return '✕';
      default: return '';
    }
  };

  const renderYear = (year: number, startMonth: number = 0) => {
    // Filter months to only show from startMonth onwards
    const monthsToShow = MONTHS.slice(startMonth);
    const monthIndices = Array.from({ length: monthsToShow.length }, (_, i) => i + startMonth);
    
    if (monthsToShow.length === 0) return null;

    return (
      <div key={year} className="space-y-3">
        <h4 className="text-white/60 text-sm font-semibold">{year}</h4>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {monthIndices.map((idx) => {
            const monthKey = `${year}-${String(idx + 1).padStart(2, '0')}`;
            const data = calendar[monthKey];
            const status = data?.status || 'available';
            
            return (
              <button
                key={monthKey}
                onClick={() => toggleMonthStatus(monthKey)}
                className={`p-3 rounded-lg border transition-all hover:scale-105 ${getStatusColor(status)}`}
                title={`Click to toggle. Current: ${status}`}
              >
                <div className="text-xs font-medium">{MONTHS[idx]}</div>
                <div className="text-lg font-bold mt-1">{getStatusIcon(status)}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <GlassCard className="p-4">
        <div className="flex items-center justify-center h-32">
          <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
        </div>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="p-5 border-purple-500/20">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-purple-400" />
          <h3 className="text-white font-semibold text-base">Availability Calendar</h3>
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          size="sm"
          className="bg-purple-600 hover:bg-purple-500 text-white"
        >
          {saving ? <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />Saving…</> : <><Save className="w-3.5 h-3.5 mr-1.5" />Save</>}
        </Button>
      </div>

      <p className="text-white/40 text-xs mb-4">
        Click any month to toggle availability status. The badge on the home page automatically shows the current month's status. Displaying remaining months of {currentYear} only.
      </p>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mb-5 p-3 bg-white/5 rounded-lg">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500/40 flex items-center justify-center text-xs text-green-300">✓</div>
          <span className="text-white/60 text-xs">Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-yellow-500/40 flex items-center justify-center text-xs text-yellow-300">~</div>
          <span className="text-white/60 text-xs">Busy</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-500/40 flex items-center justify-center text-xs text-red-300">✕</div>
          <span className="text-white/60 text-xs">Booked</span>
        </div>
      </div>

      {/* Custom messages */}
      <div className="space-y-2 mb-5 p-3 bg-white/5 rounded-lg">
        <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-2">Custom Messages (Optional)</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div>
            <label className="text-xs text-green-400/80 mb-1 block">Available</label>
            <Input
              value={customMessages.available}
              onChange={e => setCustomMessages(p => ({ ...p, available: e.target.value }))}
              placeholder="Now booking: [month]"
              className="bg-black/40 border-green-500/20 text-white text-xs h-8"
            />
          </div>
          <div>
            <label className="text-xs text-yellow-400/80 mb-1 block">Busy</label>
            <Input
              value={customMessages.busy}
              onChange={e => setCustomMessages(p => ({ ...p, busy: e.target.value }))}
              placeholder="Limited availability"
              className="bg-black/40 border-yellow-500/20 text-white text-xs h-8"
            />
          </div>
          <div>
            <label className="text-xs text-red-400/80 mb-1 block">Booked</label>
            <Input
              value={customMessages.booked}
              onChange={e => setCustomMessages(p => ({ ...p, booked: e.target.value }))}
              placeholder="Fully booked"
              className="bg-black/40 border-red-500/20 text-white text-xs h-8"
            />
          </div>
        </div>
        <p className="text-white/25 text-xs mt-2">
          If empty, default messages will be used
        </p>
      </div>

      {/* Calendar grid - only showing remaining months of current year */}
      <div className="space-y-6">
        {renderYear(currentYear, currentMonth)}
      </div>

      {/* Message */}
      {message && (
        <div className={`flex items-start gap-2 p-2 rounded-lg text-xs mt-4 ${
          message.type === 'success'
            ? 'bg-green-500/10 border border-green-500/20 text-green-300'
            : 'bg-red-500/10 border border-red-500/20 text-red-300'
        }`}>
          {message.type === 'success'
            ? <CheckCircle2 className="w-3 h-3 mt-0.5 flex-shrink-0" />
            : <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />}
          <span className="flex-1">{message.text}</span>
          <button onClick={() => setMessage(null)}><X className="w-3 h-3 opacity-60 hover:opacity-100" /></button>
        </div>
      )}
    </GlassCard>
  );
}