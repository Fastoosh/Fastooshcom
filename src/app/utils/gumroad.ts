// Gumroad hosted-checkout helpers.
//
// The buy button opens Gumroad's hosted checkout in a new tab (keeping
// fastoosh.com open behind it). After paying, the customer gets their license
// by email and sees it in their account's My Licenses. We don't use Gumroad's
// overlay widget — it doesn't bind reliably to SPA-rendered anchors.
//
// Prefill/attribution: Gumroad forwards query params to the sale's url_params,
// which the webhook can read. We pass email + tool_version_id + session_id.

export function buildGumroadCheckoutUrl(opts: {
  baseUrl: string;
  email?: string;
  userId?: string;
  toolVersionId?: string;
  sessionId?: string;
}): string {
  const { baseUrl, email, userId, toolVersionId, sessionId } = opts;
  if (!baseUrl) return '/work-with-us';
  try {
    const url = new URL(baseUrl);
    if (email) url.searchParams.set('email', email);
    if (toolVersionId) url.searchParams.set('tool_version_id', toolVersionId);
    if (userId)        url.searchParams.set('user_id', userId);
    if (sessionId)     url.searchParams.set('session_id', sessionId);
    return url.toString();
  } catch {
    return baseUrl;
  }
}

// ── Sign in, then pay ─────────────────────────────────────────────────────────
// Buying needs no account. A visitor who chooses "Sign in and continue" goes on
// to the checkout by itself once signed in. Google and Discord leave the page,
// so the checkout link waits in this tab until /auth/callback picks it up.

const PENDING_KEY = 'fastoosh_checkout';
const PENDING_MAX_AGE = 15 * 60 * 1000;

const isGumroadUrl = (value: string): boolean => {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === 'https:' && (hostname === 'gumroad.com' || hostname.endsWith('.gumroad.com'));
  } catch {
    return false;
  }
};

/** Keeps the checkout link for after the sign-in; no link forgets an older one. */
export function rememberCheckout(checkoutUrl?: string): void {
  try {
    if (checkoutUrl && isGumroadUrl(checkoutUrl)) {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ url: checkoutUrl, at: Date.now() }));
    } else {
      sessionStorage.removeItem(PENDING_KEY);
    }
  } catch { /* storage blocked: the sign-in still works, it ends on the account page */ }
}

/** The waiting checkout link. Null when there is none or it is too old. */
export function waitingCheckout(): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
    if (!saved || !isGumroadUrl(saved.url) || !(Date.now() - saved.at < PENDING_MAX_AGE)) return null;
    return saved.url;
  } catch {
    return null;
  }
}

/** Opens the checkout in this tab: browsers block a new tab that no click asked for. */
export function continueToCheckout(checkoutUrl: string, user?: { id?: string; email?: string } | null): void {
  window.location.assign(buildGumroadCheckoutUrl({ baseUrl: checkoutUrl, email: user?.email, userId: user?.id }));
}

export function openGumroadCheckout(checkoutUrl: string): void {
  if (!checkoutUrl) return;
  window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
}
