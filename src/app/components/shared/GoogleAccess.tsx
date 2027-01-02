// Data Automator page: why the panel asks for access to Google Sheets, and what it
// does with the data. Google reads this page when it checks the app, so keep it in
// line with the privacy policy. scripts/prerender.mjs uses the same texts.
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { GlassCard } from './GlassCard';
import texts from '../../data/googleAccess.json';

export function GoogleAccess() {
  const { i18n } = useTranslation();
  const c = texts[(i18n.language || 'en').slice(0, 2) as keyof typeof texts] ?? texts.en;
  return (
    <motion.section id="google-data" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mb-20">
      <GlassCard className="p-6">
        <h2 className="text-lg text-white mb-2">{c.title}</h2>
        <p className="text-white/65 text-sm leading-relaxed mb-6">{c.intro}</p>
        <div className="grid gap-6 md:grid-cols-2">
          {c.items.map(i => (
            <div key={i.title}>
              <h3 className="text-sm font-bold text-white mb-1">{i.title}</h3>
              <p className="text-white/65 text-sm leading-relaxed">{i.text}</p>
            </div>
          ))}
        </div>
        <Link to="/privacy" className="inline-flex items-center gap-2 mt-6 text-sm text-purple-300 hover:text-purple-200">
          {c.link}<ArrowRight className="w-4 h-4 rtl:rotate-180" />
        </Link>
      </GlassCard>
    </motion.section>
  );
}
