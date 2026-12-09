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

/** Who moved the observer: the map itself, or anything else (search, form, link). */
export type ObserverSource = 'map' | 'other';

/** Display units for distance and elevation. A personal preference: not part of the link. */
export type Units = 'metric' | 'imperial';
const UNITS_KEY = 'moon-map:units';

/** The collapsible result panels. Which are open is a view preference too, kept like the units. */
export const PANEL_IDS = ['moon'] as const;
export type PanelId = (typeof PANEL_IDS)[number];
export type PanelState = Record<PanelId, boolean>;
const PANELS_KEY = 'moon-map:panels';
const DEFAULT_PANELS: PanelState = { moon: true };

/** On/off view preferences, kept like the units; both default to on. */
const VERDICT_KEY = 'moon-map:verdict';
const MOONLIGHT_KEY = 'moon-map:moonlight';

export interface AppStore extends UrlState {
  /** Messages about things the app corrected (e.g. bad URL params). */
  notices: string[];
  elevationStatus: ElevationStatus;
  /**
   * Counts observer moves that did not come from the map (search, form, link): the map recentres
   * on each one, even when it picks the same place again, and never after its own clicks.
   */
  externalMoves: number;
  units: Units;
  /** Which result panels are open (the others show only their header). */
  panels: PanelState;
  /** The viewing verdict line above the Moon panel is shown. */
  showVerdict: boolean;
  /** The moonlight effect (map glow, lit panel edges) is on. */
  moonlight: boolean;
  /** The timeline sits in Place and time, or (tablets and up) in its own wide panel. */
  timelineExpanded: boolean;
  /** Map pixels covered from the left by the Place and time panel: the map pads its camera by it. */
  mapInsetLeft: number;
  /**
   * Move the observer (rounded to URL precision); clears any elevation lookup status. Pass
   * `elevationKnown: false` when `observer.elevationM` is a placeholder awaiting a lookup, and
   * `source: 'map'` when the map set it.
   */
  setObserver: (
    observer: Observer,
    placeName: string | null,
    options?: { elevationKnown?: boolean; source?: ObserverSource },
  ) => void;
  setElevation: (elevationM: number) => void;
  setElevationStatus: (status: ElevationStatus) => void;
  setInstant: (instant: Date) => void;
  setInstantToNow: () => void;
  setRefraction: (refraction: boolean) => void;
  setUnits: (units: Units) => void;
  setPanelOpen: (id: PanelId, open: boolean) => void;
  setShowVerdict: (show: boolean) => void;
  setMoonlight: (on: boolean) => void;
  setTimelineExpanded: (expanded: boolean) => void;
  setMapInsetLeft: (px: number) => void;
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

/** Reads a stored preference; storage can be blocked (privacy mode) or hold anything. */
function readStored<T>(key: string, parse: (raw: string | null) => T): T {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return parse(null);
  }
}

function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // not persisted: the choice still applies for this visit
  }
}

const parseUnits = (raw: string | null): Units => (raw === 'imperial' ? 'imperial' : 'metric');
const parseOn = (raw: string | null): boolean => raw !== 'off';
const storeOn = (key: string, on: boolean) => writeStored(key, on ? 'on' : 'off');

function parsePanels(raw: string | null): PanelState {
  const panels = { ...DEFAULT_PANELS };
  let stored: unknown;
  try {
    stored = raw === null ? null : JSON.parse(raw);
  } catch {
    return panels;
  }
  if (typeof stored !== 'object' || stored === null) return panels;
  for (const id of PANEL_IDS) {
    const open: unknown = (stored as Record<string, unknown>)[id];
    if (typeof open === 'boolean') panels[id] = open;
  }
  return panels;
}

export const useAppStore = create<AppStore>()((set) => ({
  ...initial.state,
  notices: initial.notices,
  elevationStatus: { state: 'idle' },
  externalMoves: 0,
  units: readStored(UNITS_KEY, parseUnits),
  panels: readStored(PANELS_KEY, parsePanels),
  showVerdict: readStored(VERDICT_KEY, parseOn),
  moonlight: readStored(MOONLIGHT_KEY, parseOn),
  timelineExpanded: false,
  mapInsetLeft: 0,
  setObserver: (observer, placeName, { elevationKnown = true, source = 'other' } = {}) =>
    set((s) => ({
      observer: roundObserver(observer),
      elevationKnown,
      externalMoves: source === 'map' ? s.externalMoves : s.externalMoves + 1,
      placeName,
      elevationStatus: { state: 'idle' },
    })),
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
  setUnits: (units) => {
    writeStored(UNITS_KEY, units);
    set({ units });
  },
  setPanelOpen: (id, open) =>
    set((s) => {
      const panels = { ...s.panels, [id]: open };
      writeStored(PANELS_KEY, JSON.stringify(panels));
      return { panels };
    }),
  setShowVerdict: (showVerdict) => {
    storeOn(VERDICT_KEY, showVerdict);
    set({ showVerdict });
  },
  setMoonlight: (moonlight) => {
    storeOn(MOONLIGHT_KEY, moonlight);
    set({ moonlight });
  },
  setTimelineExpanded: (timelineExpanded) => set({ timelineExpanded }),
  setMapInsetLeft: (mapInsetLeft) => set({ mapInsetLeft }),
  dismissNotices: () => set({ notices: [] }),
}));
