// Matches what comes from Gumroad with the plans a tool already has, so an
// import updates a plan instead of adding a second copy of it.

export interface GumroadImportPayload {
  versionName: string;
  pricingModel: 'subscription' | 'lifetime';
  monthlyPrice?: string;
  yearlyPrice?: string;
  lifetimePrice?: string;
  checkoutUrl: string;
  gumroadProductId: string;
  gumroadVariantId: string;
  /** The Gumroad product has no variants: the product itself is the plan. */
  wholeProduct?: boolean;
}

export interface ImportablePlan {
  id: string;
  versionType: string;
  licenseType?: 'free' | 'trial' | 'subscription' | 'lifetime';
  pricingModel: 'subscription' | 'lifetime';
  monthlyPrice?: string;
  yearlyPrice?: string;
  lifetimePrice?: string;
  downloadUrl: string;
  gumroadProductId?: string;
  gumroadVariantId?: string;
}

const norm = (s?: string | null) => (s ?? '').trim().toLowerCase();

export const licenseTypeFromImport = (p: GumroadImportPayload): 'free' | 'subscription' | 'lifetime' => {
  if (!p.monthlyPrice && !p.yearlyPrice && !p.lifetimePrice) return 'free';
  return p.pricingModel === 'subscription' ? 'subscription' : 'lifetime';
};

/** The plan each payload updates, or null when it is a new plan. A plan is used once. */
export function matchImport<T extends ImportablePlan>(plans: T[], payloads: GumroadImportPayload[]): (T | null)[] {
  const used = new Set<string>();
  const result: (T | null)[] = payloads.map(() => null);
  const pass = (find: (p: GumroadImportPayload, free: T[]) => T | undefined) =>
    payloads.forEach((p, i) => {
      if (result[i]) return;
      const hit = find(p, plans.filter(v => !used.has(v.id)));
      if (hit) { result[i] = hit; used.add(hit.id); }
    });

  const sameProduct = (v: T, p: GumroadImportPayload) =>
    !!norm(v.gumroadProductId) && norm(v.gumroadProductId) === norm(p.gumroadProductId);

  // 1. Same Gumroad product and variant.
  pass((p, free) => free.find(v => sameProduct(v, p) && norm(v.gumroadVariantId) === norm(p.gumroadVariantId)));
  // 2. Product without variants whose title changed on Gumroad.
  pass((p, free) => {
    const same = p.wholeProduct ? free.filter(v => sameProduct(v, p)) : [];
    return same.length === 1 ? same[0] : undefined;
  });
  // 3. Same plan name, on a plan not linked to a Gumroad variant yet.
  pass((p, free) => free.find(v =>
    norm(v.versionType) === norm(p.versionName) &&
    (!norm(v.gumroadProductId) || (sameProduct(v, p) && !norm(v.gumroadVariantId)))));
  return result;
}

/**
 * What the import changes on an existing plan: price, type, checkout link and
 * Gumroad IDs. The name, color, features and texts stay as they are.
 */
export function importUpdates(plan: ImportablePlan, p: GumroadImportPayload): Partial<ImportablePlan> {
  const type = licenseTypeFromImport(p);
  // Gumroad gives one billing period at a time: keep the other one if the plan has it.
  const keep = type === 'subscription' && plan.pricingModel === 'subscription';
  const next: Partial<ImportablePlan> = {
    licenseType: plan.licenseType === 'trial' && type !== 'free' ? 'trial' : type,
    pricingModel: p.pricingModel,
    monthlyPrice: p.monthlyPrice ?? (keep ? plan.monthlyPrice : ''),
    yearlyPrice: p.yearlyPrice ?? (keep ? plan.yearlyPrice : ''),
    lifetimePrice: p.lifetimePrice ?? '',
  };
  // A free plan with its own download link keeps it.
  const ownDownload = type === 'free' && !!plan.downloadUrl && !/gumroad\.com|gum\.co/i.test(plan.downloadUrl);
  if (!ownDownload) {
    next.downloadUrl = p.checkoutUrl || plan.downloadUrl;
    next.gumroadProductId = p.gumroadProductId;
    next.gumroadVariantId = p.gumroadVariantId;
  }
  const changed = Object.entries(next).filter(([k, v]) => (plan[k as keyof ImportablePlan] ?? '') !== (v ?? ''));
  return Object.fromEntries(changed) as Partial<ImportablePlan>;
}

const priceOf = (v: Partial<ImportablePlan>) =>
  [v.lifetimePrice, v.monthlyPrice && `${v.monthlyPrice}/month`, v.yearlyPrice && `${v.yearlyPrice}/year`]
    .filter(Boolean).join(', ') || 'Free';

/** One short sentence for the admin, e.g. `“Pro” updated (price $69 → $79).` */
export function describeUpdate(plan: ImportablePlan, updates: Partial<ImportablePlan>): string {
  const parts: string[] = [];
  const before = priceOf(plan), after = priceOf({ ...plan, ...updates });
  if (before !== after) parts.push(`price ${before} → ${after}`);
  if (updates.downloadUrl !== undefined) parts.push('link');
  if (!parts.length && (updates.licenseType || updates.pricingModel)) parts.push('plan type');
  if (!parts.length && (updates.gumroadProductId !== undefined || updates.gumroadVariantId !== undefined)) parts.push('Gumroad IDs');
  return parts.length ? `“${plan.versionType}” updated (${parts.join(', ')}).` : `“${plan.versionType}” is already up to date.`;
}
