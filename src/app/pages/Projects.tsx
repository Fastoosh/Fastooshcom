import { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { Link, useSearchParams } from "react-router";
import { ProjectShowcase } from "../components/projects/ProjectShowcase";
import { GlassCard } from "../components/shared/GlassCard";
import { NeonButton } from "../components/shared/NeonButton";
import { SeoHead } from "../components/shared/SeoHead";
import { usePageOverrides } from "../utils/pageContent";
import { useTranslation } from "react-i18next";
import { fetchTranslations, deepMergeTranslations } from "../utils/translations";
import { api } from "../utils/api";

// Fallback projects (used if API fails or returns no data)
// Projects from the API also carry a slug.
type ListProject = (typeof fallbackProjects)[number] & { slug?: string; baseCategory?: string };

const fallbackProjects = [
  {
    id: "fintech-explainer",
    title: "FinTech Product Launch",
    category: "Product",
    description: "2.3M views, 340% increase in sign-ups",
    imageUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80"
  },
  {
    id: "saas-onboarding",
    title: "SaaS Onboarding Flow",
    category: "Product",
    description: "40% faster user activation",
    imageUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80"
  },
  {
    id: "brand-identity",
    title: "Tech Brand Identity",
    category: "Brand",
    description: "Complete visual system in 3 weeks",
    imageUrl: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=800&q=80"
  },
  {
    id: "product-demo",
    title: "Product Demo Video",
    category: "Product",
    description: "Featured at TechCrunch Disrupt",
    imageUrl: "https://images.unsplash.com/photo-1551434678-e076c223a692?w=800&q=80"
  },
  {
    id: "social-campaign",
    title: "Social Media Campaign",
    category: "Social",
    description: "5M impressions in 2 weeks",
    imageUrl: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=800&q=80"
  },
  {
    id: "ui-animations",
    title: "App UI Animations",
    category: "Product",
    description: "150+ micro-interactions",
    imageUrl: "https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?w=800&q=80"
  },
  {
    id: "crypto-brand",
    title: "Crypto Platform Rebrand",
    category: "Brand",
    description: "Brand recognition up 200%",
    imageUrl: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800&q=80"
  },
  {
    id: "ecommerce-ads",
    title: "E-commerce Ad Series",
    category: "Campaign",
    description: "ROAS 8.5x",
    imageUrl: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&q=80"
  },
];

export function Projects() {
  const { t, i18n } = useTranslation();
  // Text edited in Admin → Page Text → Projects page.
  const { pt } = usePageOverrides('projects');
  // New video-first layout, shown only at /projects?layout=new until approved.
  const [searchParams] = useSearchParams();
  const newLayout = searchParams.get('layout') === 'new';
  const [activeCategory, setActiveCategory] = useState("all");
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
        }));
        setProjects(merged);
      } else {
        // API unavailable or table empty — show fallback projects
        setProjects(fallbackProjects);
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

  const filteredProjects = activeCategory === "all" 
    ? projects 
    : projects.filter(p => p.category === activeCategory);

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
          className={`text-center ${newLayout ? 'mb-10' : 'mb-16'}`}
        >
          {newLayout && (
            <p dir="ltr" className="inline-block mb-6 px-4 py-2 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-200 text-sm">Preview of the new layout. Visitors still see the current page.</p>
          )}
          <h1 className="text-5xl md:text-6xl tracking-tight mb-6">
            {pt('titlePart1') ?? t('projects.titlePart1')}
            <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent"> {pt('titlePart2') ?? t('projects.titlePart2')}</span>
          </h1>
          <p className="text-xl text-white/60 max-w-2xl mx-auto">
            {pt('subtitle') ?? t('projects.subtitle')}
          </p>
        </motion.div>

        {/* Filters */}
        {!loading && !newLayout && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-wrap justify-center gap-3 mb-16"
        >
          {["all", ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean)))].map((category) => {
            const isActive = category === activeCategory;
            const label = category === "all" ? pt('allFilter') ?? t('projects.allFilter') : categoryTranslations[category] || category;
            return (
              <button
                key={category}
                onClick={() => setActiveCategory(category)}
                className={`px-6 py-2 rounded-full backdrop-blur-xl transition-all duration-300 ${
                  isActive
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border border-transparent'
                    : 'bg-white/5 text-white/70 border border-white/20 hover:bg-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </motion.div>
        )}

        {/* Projects Grid */}
        {loading ? (
          // Skeleton grid — same aspect-square layout the real content will
          // use, pulsing so the user knows something is loading. Nine squares
          // (three rows of three at lg+) fills the viewport nicely.
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={`skeleton-${i}`}
                className="aspect-square rounded-2xl bg-white/5 border border-white/8 animate-pulse"
              />
            ))}
          </div>
        ) : newLayout ? (
          <ProjectShowcase
            projects={showcaseProjects}
            categoryLabel={(c) => categoryTranslations[c] || c}
            allLabel={pt('allFilter') ?? t('projects.allFilter')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                layout
              >
                <Link to={`/projects/${project.slug || project.id}`}>
                  <GlassCard hover neonBorder className="overflow-hidden group aspect-square">
                    {/* Full-bleed image */}
                    <img
                      src={project.imageUrl}
                      alt={project.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {/* Title-only hover overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-6" style={{ zIndex: 5 }}>
                      <h3 className="text-white text-xl font-semibold leading-snug drop-shadow-lg">
                        {project.title}
                      </h3>
                    </div>
                  </GlassCard>
                </Link>
              </motion.div>
            ))}
          </div>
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