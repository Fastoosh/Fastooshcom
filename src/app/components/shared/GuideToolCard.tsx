// The end of a guide: the tool it is about, as a live card with one clear button.
// Tools with a free plan invite to try it (green); the others lead to the page (violet).
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Check, Download } from 'lucide-react';
import { Cta } from './Cta';
import { GlassCard } from './GlassCard';
import { LiveCard } from './LiveCard';

const price = (v: any) => {
  const p = String(v?.lifetimePrice ?? '').trim();
  return p ? (/^\d/.test(p) ? `$${p}` : p) : '';
};

export function GuideToolCard({ tool }: { tool: any }) {
  const navigate = useNavigate();
  const page = `/tools/${tool.slug}`;
  const versions: any[] = tool.versions || [];
  const free = versions.some(v => /free/i.test(v.versionType || ''));
  const paid = versions.find(v => price(v));
  const facts = [
    tool.cardNotes?.tool?.trim(), // the line written in Admin → Tools
    paid && `${paid.versionType}: ${price(paid)}`,
  ].filter(Boolean) as string[];

  return (
    <LiveCard accent={free ? '16, 185, 129' : undefined} onClick={() => navigate(page)}>
      <GlassCard className="p-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          {tool.imageUrl && (
            <div className="relative overflow-hidden flex-shrink-0 aspect-square sm:aspect-auto sm:w-[17rem]">
              <img src={tool.imageUrl} alt={tool.name} loading="lazy" decoding="async" className="lc-zoom absolute inset-0 w-full h-full object-cover" />
            </div>
          )}
          <div className="p-6 sm:p-8 flex-1 min-w-0">
            <h2 className="text-2xl text-white leading-tight">{tool.name}</h2>
            {tool.tagline && <p className="text-white/70 mt-2">{tool.tagline}</p>}
            {facts.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm text-white/75">
                {facts.map(f => <li key={f} className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400 flex-shrink-0" /> {f}</li>)}
              </ul>
            )}
            <div className="mt-6">
              <Cta tone={free ? 'go' : 'buy'} size="lg" shine arrow icon={free ? <Download /> : undefined} to={page} onClick={e => e.stopPropagation() /* the card does the same */}>
                {free ? 'Try it free' : 'See the tool'}
              </Cta>
            </div>
          </div>
        </div>
      </GlassCard>
    </LiveCard>
  );
}

/** For readers whose job needs something of their own. */
export function CustomToolLine() {
  return (
    <p className="mt-6 text-center text-sm text-white/60">
      Need a tool made for your own workflow?{' '}
      <Link to="/work-with-us" className="inline-flex items-center gap-1 text-purple-300 hover:text-purple-200 underline underline-offset-4 decoration-purple-300/40">
        Work with us <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
      </Link>
    </p>
  );
}
