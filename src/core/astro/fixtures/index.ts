/**
 * Typed access to the committed JPL Horizons fixtures, plus test-only angle helpers.
 * Test support only — never import from production code.
 */
import { DEG2RAD, RAD2DEG } from 'astronomy-engine';
import positionsJson from './horizons-positions.json';
import rtsJson from './horizons-rts.json';

export interface PositionFixture {
  site: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  utc: string;
  refracted: boolean;
  raHours: number;
  decDeg: number;
  azimuthDeg: number;
  altitudeDeg: number;
  illuminatedPercent: number;
  /** Observer-table "delta": light-time corrected (barycentric), up to ±40 km off geometric. */
  lightTimeRangeKm: number;
  /** Instantaneous observer→Moon distance (VECTORS, VEC_CORR=NONE): what `distanceKm` means. */
  geometricRangeKm: number;
  stoDeg: number;
}

export interface RtsFixture {
  id: string;
  site: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  windowStartUtc: string;
  windowEndUtc: string;
  events: {
    kind: 'rise' | 'transit' | 'set';
    utc: string;
    azimuthDeg: number;
    altitudeDeg: number;
  }[];
}

export const positionFixtures = positionsJson.cases as PositionFixture[];
export const rtsFixtures = rtsJson.cases as RtsFixture[];

/** Great-circle angle in arcminutes between two (longitude-like, latitude-like) directions in degrees. */
export function separationArcmin(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const [p1, p2, dl] = [lat1 * DEG2RAD, lat2 * DEG2RAD, (lon2 - lon1) * DEG2RAD];
  // Vincenty form: well-conditioned for tiny and large angles alike.
  const y = Math.hypot(
    Math.cos(p2) * Math.sin(dl),
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl),
  );
  const x = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl);
  return Math.atan2(y, x) * RAD2DEG * 60;
}

export function caseLabel(f: { site: string; utc: string; refracted?: boolean }): string {
  return `${f.site} ${f.utc}${f.refracted ? ' (refracted)' : ''}`;
}
