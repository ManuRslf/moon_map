import { z } from 'zod';
import { OBSERVER_LIMITS, type Observer } from '../core/types';

/** The shareable part of the app state, mirrored in the URL query string. */
export interface UrlState {
  observer: Observer;
  /** False while the ground elevation is not known (sea level is used meanwhile; no `elev`). */
  elevationKnown: boolean;
  placeName: string | null;
  /** False while the place is only the app's default: the user is asked for theirs. */
  placeChosen: boolean;
  instant: Date;
  refraction: boolean;
}

/** The part of the state that says where. */
export type Place = Pick<UrlState, 'observer' | 'elevationKnown' | 'placeName' | 'placeChosen'>;

export interface ParsedUrlState {
  state: UrlState;
  /** Names of params that were present but unusable (defaults were used instead). */
  invalid: string[];
}

const numberParam = ([min, max]: readonly [number, number]) =>
  z.string().trim().min(1).transform(Number).pipe(z.number().min(min).max(max));

const schemas = {
  lat: numberParam(OBSERVER_LIMITS.latitude),
  lon: numberParam(OBSERVER_LIMITS.longitude),
  elev: numberParam(OBSERVER_LIMITS.elevationM),
  // Explicit UTC offset required: a bare local time would be ambiguous.
  t: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
  refr: z.enum(['0', '1']).transform((v) => v === '1'),
  place: z.string().trim().min(1).max(200),
};

type Key = keyof typeof schemas;

/**
 * The observer at the precision the URL keeps (5 decimals ≈ 1 m, whole metres). The store holds
 * only rounded observers, so a shared link reproduces exactly what the sharer saw.
 */
export function roundObserver({ latitude, longitude, elevationM }: Observer): Observer {
  return {
    latitude: Number(latitude.toFixed(5)),
    longitude: Number(longitude.toFixed(5)),
    elevationM: Math.round(elevationM),
  };
}

export function parseUrlState(search: string, defaults: UrlState): ParsedUrlState {
  const params = new URLSearchParams(search);
  const invalid: string[] = [];

  function read<K extends Key>(key: K): z.output<(typeof schemas)[K]> | undefined {
    const raw = params.get(key);
    if (raw === null) return undefined;
    const parsed = schemas[key].safeParse(raw);
    if (parsed.success) return parsed.data as z.output<(typeof schemas)[K]>;
    invalid.push(key);
    return undefined;
  }

  const lat = read('lat');
  const lon = read('lon');
  const elev = read('elev');
  const place = read('place');
  const instant = read('t') ?? defaults.instant;
  const refraction = read('refr') ?? defaults.refraction;

  const latGiven = params.has('lat');
  const lonGiven = params.has('lon');
  if (latGiven !== lonGiven) invalid.push(latGiven ? 'lon' : 'lat');

  if (lat === undefined || lon === undefined) {
    return { state: { ...defaults, instant, refraction }, invalid };
  }
  return {
    state: {
      observer: roundObserver({ latitude: lat, longitude: lon, elevationM: elev ?? 0 }),
      elevationKnown: elev !== undefined,
      placeName: place ?? null,
      placeChosen: true,
      instant,
      refraction,
    },
    invalid,
  };
}

function placeParams({ observer, elevationKnown, placeName }: Place): URLSearchParams {
  const params = new URLSearchParams();
  if (placeName) params.set('place', placeName);
  params.set('lat', observer.latitude.toFixed(5));
  params.set('lon', observer.longitude.toFixed(5));
  if (elevationKnown) params.set('elev', String(Math.round(observer.elevationM)));
  return params;
}

/** A place to remember between visits, as the address writes it. */
export const serializePlace = (place: Place): string => placeParams(place).toString();

/** A remembered place; null when there is none, or it is damaged. */
export function parsePlace(raw: string | null): Place | null {
  const nowhere: UrlState = {
    observer: { latitude: 0, longitude: 0, elevationM: 0 },
    elevationKnown: false,
    placeName: null,
    placeChosen: false,
    instant: new Date(0),
    refraction: true,
  };
  const { state, invalid } = parseUrlState(raw ?? '', nowhere);
  if (invalid.length > 0 || !state.placeChosen) return null;
  const { observer, elevationKnown, placeName, placeChosen } = state;
  return { observer, elevationKnown, placeName, placeChosen };
}

/** The address: the place (once one is chosen), the moment and the refraction setting. */
export function serializeUrlState(state: UrlState): string {
  const params = state.placeChosen ? placeParams(state) : new URLSearchParams();
  params.set('t', state.instant.toISOString().replace(/\.\d{3}Z$/, 'Z'));
  params.set('refr', state.refraction ? '1' : '0');
  return `?${params.toString()}`;
}
