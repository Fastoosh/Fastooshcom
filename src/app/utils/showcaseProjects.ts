// Projects for the video tiles on the home and Projects pages, in the visitor's
// language. Everything loads together so the tiles never flash in English.
import { api } from './api';
import { deepMergeTranslations, fetchTranslations } from './translations';
import type { ShowcaseProject } from '../components/projects/ProjectShowcase';

export interface ShowcaseData {
  projects: ShowcaseProject[];
  /** English category → translated label. Empty in English. */
  categoryLabels: Record<string, string>;
}

export async function loadShowcaseProjects(lang: string): Promise<ShowcaseData> {
  const translated = lang !== 'en';
  const [response, projectTrans, categoryTrans] = await Promise.all([
    api.getProjects(),
    translated ? fetchTranslations(lang, 'projects') : {},
    translated ? fetchTranslations(lang, 'categories') : {},
  ]) as [Awaited<ReturnType<typeof api.getProjects>>, Record<string, any>, Record<string, any>];

  return translateProjects(response.success && response.data ? response.data : [], projectTrans, categoryTrans);
}

export function translateProjects(list: any[], projectTrans: Record<string, any>, categoryTrans: Record<string, any>): ShowcaseData {
  return {
    projects: list.map((p: any) => ({
      ...p,
      ...(projectTrans[p.id] ? deepMergeTranslations(p, projectTrans[p.id]) : {}),
      // Untranslated: per-project translations word the same category
      // differently, and it is used to group and filter.
      category: p.category,
      categories: p.categories,
      // Client names are brands, and partner credits are matched on them.
      client: p.client,
    })),
    categoryLabels: categoryTrans.projectCategories && typeof categoryTrans.projectCategories === 'object'
      ? categoryTrans.projectCategories
      : categoryTrans,
  };
}
