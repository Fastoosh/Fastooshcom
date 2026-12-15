// A project can be in several categories. The first one is its main category and
// is also stored in `category`, which is all that older records have.
export interface Categorised { category?: string; categories?: string[] | null }

export function categoriesOf(p: Categorised): string[] {
  const list = p.categories?.length ? p.categories : [p.category ?? ''];
  return [...new Set(list.map(c => c?.trim()).filter(Boolean))] as string[];
}

/** For links such as /projects?category=ui-ux-animation */
export const categorySlug = (name: string) =>
  name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
