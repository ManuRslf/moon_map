import { create } from 'zustand';
import { parseCloseness, type Closeness } from '../core/alps/alignment';
import type { Observer } from '../core/types';
import type { AlpsState } from '../features/alps/alpsEngine';
import type { CompassState } from '../features/shared/compassSensor';
import type { WeatherState } from '../features/weather/weatherEngine';
import { paddingOf, type MapCover, type Padding } from './mapCover';
import type { PanelName } from './panels';
import { parseUrlState, roundObserver, type UrlState, type View } from './urlState';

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

/** Which pill's panel is open (at most one); never remembered. */
export type OpenPanel = PanelName | null;

/** On/off view preferences, kept like the units; both default to on. */
const VERDICT_KEY = 'moon-map:verdict';
const MOONLIGHT_KEY = 'moon-map:moonlight';
/** The Alps alignments (default on) and how close the Moon must pass (default 'around'). */
const ALPS_KEY = 'moon-map:alps';
const ALPS_CLOSENESS_KEY = 'moon-map:alps-closeness';
/** The clouds on the map (default on). */
const CLOUDS_KEY = 'moon-map:clouds';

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
  /** The viewing verdict is shown (a headline over the map; on phones, atop the Moon card). */
  showVerdict: boolean;
  /** The moonlight effect (map glow, lit panel edges) is on. */
  moonlight: boolean;
  /** The Alps alignments are on (heat, glow and arrow on the map). */
  alpsAlignments: boolean;
  alpsCloseness: Closeness;
  /** The Alps alignments for the place and day (set by AlpsAlignments, never remembered). */
  alps: AlpsState;
  /** The forecast for the place (set by Weather, never remembered). */
  weather: WeatherState;
  /** The clouds are drawn on the map. */
  showClouds: boolean;
  openPanel: OpenPanel;
  /** The Moon card shows its full details ("Show more"); never remembered. */
  detailsOpen: boolean;
  /** On a phone, the Moon card is shown ("More info"); every visit starts without it. */
  moonInfoOpen: boolean;
  /** The phone's compass: off, waiting, a reading, or why there is none. Never remembered. */
  compass: CompassState;
  /** What covers the map's edges, by id (see mapCover.ts). */
  mapCovers: Record<string, MapCover>;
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
  /** Switch between the map and the 3D view (kept in the link). */
  setView: (view: View) => void;
  setUnits: (units: Units) => void;
  setShowVerdict: (show: boolean) => void;
  setMoonlight: (on: boolean) => void;
  setAlpsAlignments: (on: boolean) => void;
  setAlpsCloseness: (closeness: Closeness) => void;
  setAlps: (alps: AlpsState) => void;
  setWeather: (weather: WeatherState) => void;
  setShowClouds: (show: boolean) => void;
  setOpenPanel: (panel: OpenPanel) => void;
  setDetailsOpen: (open: boolean) => void;
  setMoonInfoOpen: (open: boolean) => void;
  setCompass: (compass: CompassState) => void;
  /** Reports (or, with null, withdraws) what one element covers of the map. */
  setMapCover: (id: string, cover: MapCover | null) => void;
  /** Show a message about something the app could not do (once, however often it happens). */
  addNotice: (message: string) => void;
  dismissNotices: () => void;
}

function nowToTheMinute(): Date {
  const ms = Date.now();
  return new Date(ms - (ms % 60_000));
}

/** Initial state from the current URL (falls back to Greenwich, now, refraction on). */
function initialStateFromUrl(search: string): { state: UrlState; notices: string[] } {
  const defaults: UrlState = {
    ...DEFAULT_PLACE,
    instant: nowToTheMinute(),
    refraction: true,
    view: '2d',
  };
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

export const useAppStore = create<AppStore>()((set) => ({
  ...initial.state,
  notices: initial.notices,
  elevationStatus: { state: 'idle' },
  externalMoves: 0,
  units: readStored(UNITS_KEY, parseUnits),
  showVerdict: readStored(VERDICT_KEY, parseOn),
  moonlight: readStored(MOONLIGHT_KEY, parseOn),
  alpsAlignments: readStored(ALPS_KEY, parseOn),
  alpsCloseness: readStored(ALPS_CLOSENESS_KEY, parseCloseness),
  alps: { status: 'off' },
  weather: { status: 'loading' },
  showClouds: readStored(CLOUDS_KEY, parseOn),
  openPanel: null,
  detailsOpen: false,
  moonInfoOpen: false,
  compass: { status: 'off' },
  mapCovers: {},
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
  setView: (view) => set({ view }),
  setUnits: (units) => {
    writeStored(UNITS_KEY, units);
    set({ units });
  },
  setShowVerdict: (showVerdict) => {
    storeOn(VERDICT_KEY, showVerdict);
    set({ showVerdict });
  },
  setMoonlight: (moonlight) => {
    storeOn(MOONLIGHT_KEY, moonlight);
    set({ moonlight });
  },
  setAlpsAlignments: (alpsAlignments) => {
    storeOn(ALPS_KEY, alpsAlignments);
    set({ alpsAlignments });
  },
  setAlpsCloseness: (alpsCloseness) => {
    writeStored(ALPS_CLOSENESS_KEY, alpsCloseness);
    set({ alpsCloseness });
  },
  setAlps: (alps) => set({ alps }),
  setWeather: (weather) => set({ weather }),
  setShowClouds: (showClouds) => {
    storeOn(CLOUDS_KEY, showClouds);
    set({ showClouds });
  },
  setOpenPanel: (openPanel) => set({ openPanel }),
  setDetailsOpen: (detailsOpen) => set({ detailsOpen }),
  setMoonInfoOpen: (moonInfoOpen) => set({ moonInfoOpen }),
  setCompass: (compass) => set({ compass }),
  setMapCover: (id, cover) =>
    set((s) => {
      // Unchanged (a resize that moved nothing, a hidden panel withdrawing again): no update.
      const current = s.mapCovers[id];
      if (cover ? current?.side === cover.side && current.px === cover.px : !current) return s;
      const { [id]: _withdrawn, ...others } = s.mapCovers;
      return { mapCovers: cover ? { ...others, [id]: cover } : others };
    }),
  addNotice: (message) =>
    set((s) => (s.notices.includes(message) ? s : { notices: [...s.notices, message] })),
  dismissNotices: () => set({ notices: [] }),
}));

/** The map's camera padding: what covers each edge. Select it with useShallow (a new object). */
export const selectMapPadding = (s: AppStore): Padding => paddingOf(s.mapCovers);
