// Visit statistics consent. Visits are recorded until the visitor declines
// (the owner's choice: "count until they decline"). Declining stops visit
// tracking and the lead-source notes for this browser and clears what was
// stored. The choice is kept in localStorage.

export type ConsentChoice = 'accepted' | 'declined';

export const CONSENT_KEY = 'fastoosh_consent';
const OPEN_EVENT = 'fastoosh:consent-open';
const CHANGE_EVENT = 'fastoosh:consent-change';

// What the site stores about a visit (see TrackingProvider and attribution).
const VISIT_LOCAL_KEYS = ['fastoosh_sid', 'fastoosh_sid_seen', 'fastoosh_first_touch'];
const VISIT_SESSION_KEYS = ['fastoosh_utm', 'fastoosh_visit_pages'];

export function getConsent(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'accepted' || v === 'declined' ? v : null;
  } catch { return null; }
}

export const visitsDeclined = () => getConsent() === 'declined';

export function setConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
    if (choice === 'declined') {
      for (const k of VISIT_LOCAL_KEYS) localStorage.removeItem(k);
      for (const k of VISIT_SESSION_KEYS) sessionStorage.removeItem(k);
    }
  } catch { /* storage blocked: nothing is stored anyway */ }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

/** Shows the banner again (footer link "Privacy choices"). */
export const openConsentSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

export const CONSENT_EVENTS = { open: OPEN_EVENT, change: CHANGE_EVENT };
