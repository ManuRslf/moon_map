import { z } from 'zod';
import { OBSERVER_LIMITS, type Observer } from '../core/types';

/** The map, or the street-level 3D view. */
export type View = '2d' | '3d';

/** The shareable part of the app state, mirrored in the URL query string. */
export interface UrlState {
  observer: Observer;
  /** False while the ground elevation is not known (sea level is used meanwhile; no `elev`). */
  elevationKnown: boolean;
  placeName: string | null;
  instant: Date;
  refraction: boolean;
  /** `view=3d` in the link; the map otherwise. */
  view: View;
}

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
  view: z.enum(['2d', '3d']),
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
  const view = read('view') ?? defaults.view;

  const latGiven = params.has('lat');
  const lonGiven = params.has('lon');
  if (latGiven !== lonGiven) invalid.push(latGiven ? 'lon' : 'lat');

  if (lat === undefined || lon === undefined) {
    return { state: { ...defaults, instant, refraction, view }, invalid };
  }
  return {
    state: {
      observer: roundObserver({ latitude: lat, longitude: lon, elevationM: elev ?? 0 }),
      elevationKnown: elev !== undefined,
      placeName: place ?? null,
      instant,
      refraction,
      view,
    },
    invalid,
  };
}

export function serializeUrlState(state: UrlState): string {
  const params = new URLSearchParams();
  if (state.placeName) params.set('place', state.placeName);
  params.set('lat', state.observer.latitude.toFixed(5));
  params.set('lon', state.observer.longitude.toFixed(5));
  if (state.elevationKnown) params.set('elev', String(Math.round(state.observer.elevationM)));
  params.set('t', state.instant.toISOString().replace(/\.\d{3}Z$/, 'Z'));
  params.set('refr', state.refraction ? '1' : '0');
  if (state.view === '3d') params.set('view', '3d');
  return `?${params.toString()}`;
}
