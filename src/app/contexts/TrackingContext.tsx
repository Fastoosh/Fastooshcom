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

export const TrackingContext = createContext<TrackingCtx>({
  sessionId: '',
  track:   () => {},
  setUser: () => {},
  flush:   () => {},
  flushOnExit: () => {},
});
