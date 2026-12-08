import { create } from 'zustand';
import type { Observer } from '../core/types';
import { parseUrlState, roundObserver, type UrlState } from './urlState';

const DEFAULT_PLACE: Pick<UrlState, 'observer' | 'elevationKnown' | 'placeName'> = {
  observer: { latitude: 51.4779, longitude: -0.0015, elevationM: 46 },
  elevationKnown: true,
  placeName: 'Royal Observatory Greenwich, London, United Kingdom',
};

export type ElevationStatus =
  { state: 'idle' } | { state: 'loading' } | { state: 'error'; message: string };

export interface AppStore extends UrlState {
  /** Messages about things the app corrected (e.g. bad URL params). */
  notices: string[];
  elevationStatus: ElevationStatus;
  /**
   * Move the observer (rounded to URL precision); clears any elevation lookup status. Pass
   * `elevationKnown: false` when `observer.elevationM` is a placeholder awaiting a lookup.
   */
  setObserver: (
    observer: Observer,
    placeName: string | null,
    options?: { elevationKnown: boolean },
  ) => void;
  setElevation: (elevationM: number) => void;
  setElevationStatus: (status: ElevationStatus) => void;
  setInstant: (instant: Date) => void;
  setInstantToNow: () => void;
  setRefraction: (refraction: boolean) => void;
  dismissNotices: () => void;
}

function nowToTheMinute(): Date {
  const ms = Date.now();
  return new Date(ms - (ms % 60_000));
}

/** Initial state from the current URL (falls back to Greenwich, now, refraction on). */
function initialStateFromUrl(search: string): { state: UrlState; notices: string[] } {
  const defaults: UrlState = { ...DEFAULT_PLACE, instant: nowToTheMinute(), refraction: true };
  const { state, invalid } = parseUrlState(search, defaults);
  const notices = invalid.length
    ? [`Some link parameters were not usable and were replaced by defaults: ${invalid.join(', ')}.`]
    : [];
  return { state, notices };
}

const initial = initialStateFromUrl(window.location.search);

export const useAppStore = create<AppStore>()((set) => ({
  ...initial.state,
  notices: initial.notices,
  elevationStatus: { state: 'idle' },
  setObserver: (observer, placeName, { elevationKnown } = { elevationKnown: true }) =>
    set({
      observer: roundObserver(observer),
      elevationKnown,
      placeName,
      elevationStatus: { state: 'idle' },
    }),
  setElevation: (elevationM) =>
    set((s) => ({
      observer: roundObserver({ ...s.observer, elevationM }),
      elevationKnown: true,
      elevationStatus: { state: 'idle' },
    })),
  setElevationStatus: (elevationStatus) => set({ elevationStatus }),
  setInstant: (instant) => set({ instant }),
  setInstantToNow: () => set({ instant: nowToTheMinute() }),
  setRefraction: (refraction) => set({ refraction }),
  dismissNotices: () => set({ notices: [] }),
}));
