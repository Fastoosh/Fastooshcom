import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { ProjectShowcase, type ShowcaseProject } from "../components/projects/ProjectShowcase";
import { GlassCard } from "../components/shared/GlassCard";
import { NeonButton } from "../components/shared/NeonButton";
import { SeoHead } from "../components/shared/SeoHead";
import { usePageOverrides } from "../utils/pageContent";
import { useTranslation } from "react-i18next";
import { loadShowcaseProjects } from "../utils/showcaseProjects";

export function Projects() {
  const { t, i18n } = useTranslation();
  // Text edited in Admin → Page Text → Projects page.
  const { pt } = usePageOverrides('projects');
  const [projects, setProjects] = useState<ShowcaseProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryLabels, setCategoryLabels] = useState<Record<string, string>>({});

  const loadProjects = async (lang: string, isCurrent = () => true) => {
    try {
      const result = await loadShowcaseProjects(lang);
      if (!isCurrent()) return;
      if (result.projects.length) setProjects(result.projects);
      setCategoryLabels(result.categoryLabels);
    } catch (error) {
      console.error('Error loading projects:', error);
    }
    if (isCurrent()) setLoading(false);
  };
  // On arrival and whenever the language changes.
  useEffect(() => {
    let live = true;
    loadProjects(i18n.language, () => live);
    return () => { live = false; };
  }, [i18n.language]);

  return (
    <div className="min-h-screen py-24 px-6">
      <SeoHead
        pageKey="projects"
        fallback={{
          title: "Projects — Fastoosh Motion Design Portfolio",
          description: "Explore Fastoosh's portfolio of premium motion design projects — brand films, product explainers, VFX, and UI animation for global clients.",
        }}
      />
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-10"
        >
          <h1 className="text-5xl md:text-6xl tracking-tight mb-6">
            {pt('titlePart1') ?? t('projects.titlePart1')}
            <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent"> {pt('titlePart2') ?? t('projects.titlePart2')}</span>
          </h1>
          <p className="text-xl text-white/60 max-w-2xl mx-auto">
            {pt('subtitle') ?? t('projects.subtitle')}
          </p>
        </motion.div>

        {/* Projects Grid */}
        {loading ? (
          // Same shape as the real tiles, so nothing jumps when they arrive.
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-14">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={`skeleton-${i}`} className="animate-pulse">
                <div className="aspect-video rounded-2xl bg-white/5 border border-white/8" />
                <div className="mt-4 h-6 w-1/2 rounded bg-white/5" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-white/70 mb-6">{t('projects.showcase.loadError')}</p>
            <button type="button" onClick={() => { setLoading(true); loadProjects(i18n.language); }} className="px-8 py-4 rounded-xl bg-white/5 border border-white/20 hover:bg-white/10 text-white cursor-pointer">
              {t('projects.showcase.retry')}
            </button>
          </div>
        ) : (
          <ProjectShowcase
            projects={projects}
            categoryLabel={(c) => categoryLabels[c] || c}
            allLabel={pt('allFilter') ?? t('projects.allFilter')}
          />
        )}

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mt-24"
        >
          <GlassCard className="p-12 w-full">
            <h3 className="text-2xl mb-4">{pt('ctaHeading') ?? t('projects.ctaHeading')}</h3>
            <p className="text-white/60 mb-6">{pt('ctaSubtitle') ?? t('projects.ctaSubtitle')}</p>
            <NeonButton href="/work-with-us">{t('common.workWithUs')}</NeonButton>
          </GlassCard>
        </motion.div>
      </div>
    </div>
  );
}