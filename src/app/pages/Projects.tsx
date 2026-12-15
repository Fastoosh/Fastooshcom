import { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { ProjectShowcase, type ShowcaseProject } from "../components/projects/ProjectShowcase";
import { GlassCard } from "../components/shared/GlassCard";
import { NeonButton } from "../components/shared/NeonButton";
import { SeoHead } from "../components/shared/SeoHead";
import { usePageOverrides } from "../utils/pageContent";
import { useTranslation } from "react-i18next";
import { fetchTranslations, deepMergeTranslations } from "../utils/translations";
import { api } from "../utils/api";

// baseCategory is the untranslated category, used to group and filter.
type ListProject = ShowcaseProject & { baseCategory?: string };

export function Projects() {
  const { t, i18n } = useTranslation();
  // Text edited in Admin → Page Text → Projects page.
  const { pt } = usePageOverrides('projects');
  const [projects, setProjects] = useState<ListProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryTranslations, setCategoryTranslations] = useState<Record<string, string>>({});

  // Covers initial mount AND language changes — fetches data + translations in
  // one Promise.all so the grid always renders translated content on first paint.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadProjects(i18n.language); }, [i18n.language]);

  const loadProjects = async (lang = i18n.language) => {
    try {
      // Fetch projects + translations in one go — no English flash.
      const [response, projectTrans, categoryTrans] = await Promise.all([
        api.getProjects(),
        lang !== 'en' ? fetchTranslations(lang, 'projects')   : Promise.resolve({}),
        lang !== 'en' ? fetchTranslations(lang, 'categories') : Promise.resolve({}),
      ]);

      if (response.success && response.data && response.data.length > 0) {
        const merged = response.data.map((p: any) => ({
          ...p,
          ...(lang !== 'en' && (projectTrans as Record<string, any>)[p.id]
            ? deepMergeTranslations(p, (projectTrans as Record<string, any>)[p.id])
            : {}),
          // Untranslated: per-project translations word the same category differently.
          baseCategory: p.category,
          // Client names are brands, and partner credits are matched on them.
          client: p.client,
        }));
        setProjects(merged);
      }

      if (lang !== 'en' && Object.keys(categoryTrans).length > 0) {
        const flatMap: Record<string, string> =
          (categoryTrans as any).projectCategories &&
          typeof (categoryTrans as any).projectCategories === 'object'
            ? (categoryTrans as any).projectCategories
            : (categoryTrans as Record<string, string>);
        setCategoryTranslations(flatMap);
      } else {
        setCategoryTranslations({});
      }
    } catch (error) {
      console.error('Error loading projects:', error);
    }
    setLoading(false);
  };

  const showcaseProjects = useMemo(
    () => projects.map(p => ({ ...p, category: p.baseCategory ?? p.category })),
    [projects],
  );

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
            <button type="button" onClick={() => { setLoading(true); loadProjects(); }} className="px-8 py-4 rounded-xl bg-white/5 border border-white/20 hover:bg-white/10 text-white cursor-pointer">
              {t('projects.showcase.retry')}
            </button>
          </div>
        ) : (
          <ProjectShowcase
            projects={showcaseProjects}
            categoryLabel={(c) => categoryTranslations[c] || c}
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