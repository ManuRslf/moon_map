import { create } from 'zustand';
import { parseCloseness, type Closeness } from '../core/alps/alignment';
import { normalizeAngle } from '../core/geo/angles';
import type { Observer } from '../core/types';
import type { AlpsState } from '../features/alps/alpsEngine';
import type { CompassState } from '../features/shared/compassSensor';
import type { WeatherState } from '../features/weather/weatherEngine';
import type { CardName } from './cards';
import { insetsOf, paddingOf, type MapCover, type Padding } from './mapCover';
import { addRecent, parseRecent, serializeRecent, updateRecent } from './recentPlaces';
import {
  parsePlace,
  parseUrlState,
  roundObserver,
  serializePlace,
  type Place,
  type UrlState,
} from './urlState';

/** Shown until the user chooses a place: the Royal Observatory. */
const DEFAULT_PLACE: Place = {
  observer: { latitude: 51.4779, longitude: -0.0015, elevationM: 46 },
  elevationKnown: true,
  placeName: 'Greenwich, London, United Kingdom',
  placeChosen: false,
};
/** The last place the user chose, for their next visit. Never one that came with a link. */
const PLACE_KEY = 'moon-map:place';
/** The last places chosen by name, to pick again. */
const RECENT_KEY = 'moon-map:recent';

export type ElevationStatus =
  { state: 'idle' } | { state: 'loading' } | { state: 'error'; message: string };

/** Who moved the observer: the map itself, or anything else (search, form, link). */
export type ObserverSource = 'map' | 'other';

/** Display units for distance and elevation. A personal preference: not part of the link. */
export type Units = 'metric' | 'imperial';
const UNITS_KEY = 'moon-map:units';

/** On/off view preferences, kept like the units; both default to on. */
const VERDICT_KEY = 'moon-map:verdict';
const MOONLIGHT_KEY = 'moon-map:moonlight';
/** The Alps alignments (default on) and how close the Moon must pass (default 'around'). */
const ALPS_KEY = 'moon-map:alps';
const ALPS_CLOSENESS_KEY = 'moon-map:alps-closeness';
/** The clouds on the map (default on). */
const CLOUDS_KEY = 'moon-map:clouds';

/** What is heard and felt as the time slides (both default to on). */
const TICK_KEY = 'moon-map:tick';
const VIBRATION_KEY = 'moon-map:vibration';

/** What a map click or drag replaced, for "Undo": the place, and what was remembered. */
interface MovedFrom {
  place: Place;
  remembered: string | null;
}

export interface AppStore extends UrlState {
  /** Messages about things the app corrected (e.g. bad URL params). */
  notices: string[];
  elevationStatus: ElevationStatus;
  /**
   * Counts observer moves that did not come from the map (search, form, link): the map recentres
   * on each one, even when it picks the same place again, and never after its own clicks.
   */
  externalMoves: number;
  /** Set by the map's last move of the observer, until undone, forgotten or moved otherwise. */
  movedFrom: MovedFrom | null;
  /** Counts the jumps in time (see `jumpTo`). */
  jumps: number;
  units: Units;
  /** The viewing verdict is shown (atop the Moon card, and its picture on "More info"). */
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
  /** A soft tick is heard as the time slides. */
  tickSound: boolean;
  /** A light vibration is felt as the time slides, on phones that allow it. */
  vibration: boolean;
  /** The card open over the map, one at a time; every visit starts without any. */
  openCard: CardName | null;
  /** The time is being moved inside an open card: the map behind it is sharp meanwhile. */
  timeHeld: boolean;
  /** The Moon card shows its full details ("Show more"); never remembered. */
  detailsOpen: boolean;
  /** The last places chosen by name, the latest first. */
  recentPlaces: Place[];
  /** A place is being searched for, or the device's own location. */
  findingPlace: boolean;
  /** The map is on its way to a place just chosen. */
  mapFlying: boolean;
  /** The phone's compass: off, waiting, a reading, or why there is none. Never remembered. */
  compass: CompassState;
  /** The direction up on the map at rest, degrees: 0, unless it turns with the phone. */
  mapBearing: number;
  /** The map has drawn its first view: the mountains wait for it. */
  mapDrawn: boolean;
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
  /** Puts back the place the map's last move replaced. */
  undoMove: () => void;
  /** The offer to undo has run out. */
  forgetMove: () => void;
  setElevation: (elevationM: number) => void;
  setElevationStatus: (status: ElevationStatus) => void;
  /** Moves time step by step: the slider, the Moon dragged round. */
  setInstant: (instant: Date) => void;
  /** Moves time in one go (a button, a date): the Moon is seen gliding there. */
  jumpTo: (instant: Date) => void;
  setInstantToNow: () => void;
  setRefraction: (refraction: boolean) => void;
  setUnits: (units: Units) => void;
  setShowVerdict: (show: boolean) => void;
  setMoonlight: (on: boolean) => void;
  setAlpsAlignments: (on: boolean) => void;
  setAlpsCloseness: (closeness: Closeness) => void;
  setAlps: (alps: AlpsState) => void;
  setWeather: (weather: WeatherState) => void;
  setShowClouds: (show: boolean) => void;
  setTickSound: (on: boolean) => void;
  setVibration: (on: boolean) => void;
  setOpenCard: (card: CardName | null) => void;
  setTimeHeld: (held: boolean) => void;
  setDetailsOpen: (open: boolean) => void;
  setFindingPlace: (finding: boolean) => void;
  setMapFlying: (flying: boolean) => void;
  setCompass: (compass: CompassState) => void;
  setMapBearing: (bearingDeg: number) => void;
  setMapDrawn: () => void;
  /** Reports (or, with null, withdraws) what one element covers of the map. */
  setMapCover: (id: string, cover: MapCover | null) => void;
  dismissNotices: () => void;
}

function nowToTheMinute(): Date {
  const ms = Date.now();
  return new Date(ms - (ms % 60_000));
}

/** Initial state from the current URL (else the last place chosen or Greenwich, now, refraction on). */
function initialStateFromUrl(search: string): { state: UrlState; notices: string[] } {
  const place = readStored(PLACE_KEY, parsePlace) ?? DEFAULT_PLACE;
  const defaults: UrlState = { ...place, instant: nowToTheMinute(), refraction: true };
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

/** Null forgets it. */
function writeStored(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // not persisted: the choice still applies for this visit
  }
}

const parseUnits = (raw: string | null): Units => (raw === 'imperial' ? 'imperial' : 'metric');
const parseOn = (raw: string | null): boolean => raw !== 'off';
const storeOn = (key: string, on: boolean) => writeStored(key, on ? 'on' : 'off');

const placeOf = ({ observer, elevationKnown, placeName, placeChosen }: Place): Place => ({
  observer,
  elevationKnown,
  placeName,
  placeChosen,
});

export const useAppStore = create<AppStore>()((set, get) => ({
  ...initial.state,
  notices: initial.notices,
  elevationStatus: { state: 'idle' },
  externalMoves: 0,
  movedFrom: null,
  jumps: 0,
  units: readStored(UNITS_KEY, parseUnits),
  showVerdict: readStored(VERDICT_KEY, parseOn),
  moonlight: readStored(MOONLIGHT_KEY, parseOn),
  alpsAlignments: readStored(ALPS_KEY, parseOn),
  alpsCloseness: readStored(ALPS_CLOSENESS_KEY, parseCloseness),
  alps: { status: 'off' },
  weather: { status: 'loading' },
  showClouds: readStored(CLOUDS_KEY, parseOn),
  tickSound: readStored(TICK_KEY, parseOn),
  vibration: readStored(VIBRATION_KEY, parseOn),
  openCard: null,
  timeHeld: false,
  detailsOpen: false,
  recentPlaces: readStored(RECENT_KEY, parseRecent),
  findingPlace: false,
  mapFlying: false,
  compass: { status: 'off' },
  mapBearing: 0,
  mapDrawn: false,
  mapCovers: {},
  setObserver: (observer, placeName, { elevationKnown = true, source = 'other' } = {}) => {
    const before = get();
    const byMap = source === 'map';
    const movedFrom = byMap
      ? { place: placeOf(before), remembered: readStored(PLACE_KEY, (raw) => raw) }
      : null;
    const place: Place = {
      observer: roundObserver(observer),
      elevationKnown,
      placeName,
      placeChosen: true,
    };
    writeStored(PLACE_KEY, serializePlace(place));
    const recentPlaces = byMap ? before.recentPlaces : addRecent(before.recentPlaces, place);
    if (!byMap && placeName !== null) writeStored(RECENT_KEY, serializeRecent(recentPlaces));
    set({
      ...place,
      movedFrom,
      recentPlaces,
      externalMoves: byMap ? before.externalMoves : before.externalMoves + 1,
      elevationStatus: { state: 'idle' },
    });
  },
  undoMove: () => {
    const { movedFrom } = get();
    if (!movedFrom) return;
    writeStored(PLACE_KEY, movedFrom.remembered);
    set({ ...movedFrom.place, movedFrom: null, elevationStatus: { state: 'idle' } });
  },
  forgetMove: () => set({ movedFrom: null }),
  setElevation: (elevationM) => {
    const before = placeOf(get());
    const place: Place = {
      ...before,
      observer: roundObserver({ ...before.observer, elevationM }),
      elevationKnown: true,
    };
    // The height of the remembered place is remembered with it; that of a link's place is not.
    if (readStored(PLACE_KEY, (raw) => raw) === serializePlace(before)) {
      writeStored(PLACE_KEY, serializePlace(place));
    }
    const recentPlaces = updateRecent(get().recentPlaces, place);
    if (recentPlaces.length > 0) writeStored(RECENT_KEY, serializeRecent(recentPlaces));
    set({ ...place, recentPlaces, elevationStatus: { state: 'idle' } });
  },
  setElevationStatus: (elevationStatus) => set({ elevationStatus }),
  setInstant: (instant) => set({ instant }),
  jumpTo: (instant) => set((s) => ({ instant, jumps: s.jumps + 1 })),
  setInstantToNow: () => get().jumpTo(nowToTheMinute()),
  setRefraction: (refraction) => set({ refraction }),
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
  setTickSound: (tickSound) => {
    storeOn(TICK_KEY, tickSound);
    set({ tickSound });
  },
  setVibration: (vibration) => {
    storeOn(VIBRATION_KEY, vibration);
    set({ vibration });
  },
  setOpenCard: (openCard) => set({ openCard, timeHeld: false }),
  setTimeHeld: (timeHeld) => set({ timeHeld }),
  setDetailsOpen: (detailsOpen) => set({ detailsOpen }),
  setFindingPlace: (findingPlace) => set({ findingPlace }),
  setMapFlying: (mapFlying) => set({ mapFlying }),
  setCompass: (compass) => set({ compass }),
  setMapBearing: (bearingDeg) => set({ mapBearing: Math.round(normalizeAngle(bearingDeg)) % 360 }),
  setMapDrawn: () => set({ mapDrawn: true }),
  setMapCover: (id, cover) =>
    set((s) => {
      // Unchanged (a resize that moved nothing, a hidden panel withdrawing again): no update.
      const current = s.mapCovers[id];
      const same =
        current?.side === cover?.side &&
        current?.px === cover?.px &&
        current?.floating === cover?.floating;
      if (same) return s;
      const { [id]: _withdrawn, ...others } = s.mapCovers;
      return { mapCovers: cover ? { ...others, [id]: cover } : others };
    }),
  dismissNotices: () => set({ notices: [] }),
}));

/** The map's camera padding: what covers each edge. Select it with useShallow (a new object). */
export const selectMapPadding = (s: AppStore): Padding => paddingOf(s.mapCovers);
/** How far in from each edge what is written on the map has to stay. */
export const selectMapInsets = (s: AppStore): Padding => insetsOf(s.mapCovers);
