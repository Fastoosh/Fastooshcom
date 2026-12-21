import { createContext } from 'react';

export interface TrackFn {
  (type: string, data?: Record<string, any>): void;
}

export interface TrackingCtx {
  sessionId: string;
  track: TrackFn;
  /** Call when user identity is known (after sign-in / auth check) */
  setUser: (userId: string, email: string) => void;
  /** Force-flush the event queue now */
  flush: () => void;
  /** Send the queue now in a way that survives the page closing (tab hidden or closed) */
  flushOnExit: () => void;
}

// Lets plain functions (video stat helpers and the like) record an event
// without the hook. The provider plugs its track() in here.
let bridge: TrackFn | null = null;
export function setTrackBridge(fn: TrackFn | null) { bridge = fn; }
/** Record a visitor event from outside a React component. */
export function trackEvent(type: string, data: Record<string, any> = {}) { bridge?.(type, data); }

export const TrackingContext = createContext<TrackingCtx>({
  sessionId: '',
  track:   () => {},
  setUser: () => {},
  flush:   () => {},
  flushOnExit: () => {},
});
