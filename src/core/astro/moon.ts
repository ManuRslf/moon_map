import { Body, Equator, Horizon, KM_PER_AU, Observer as AstroObserver } from 'astronomy-engine';
import type { Observer } from '../types';

export interface MoonPosition {
  /** Degrees from true north, clockwise, [0, 360). */
  azimuthDeg: number;
  /** Degrees above the horizon (negative below), airless or refracted per options. */
  altitudeDeg: number;
  /**
   * Topocentric apparent right ascension (true equator and equinox of date), hours. With
   * refraction on it is refracted too, like Horizons' REFRACTED output (approved M1 plan).
   */
  raHours: number;
  /** Topocentric apparent declination (true equator of date), degrees; refracted like `raHours`. */
  decDeg: number;
  /**
   * Instantaneous (geometric) observer-to-Moon distance, km. Not Horizons' observer-table
   * "delta", which is light-time corrected and differs from it by up to ±40 km.
   */
  distanceKm: number;
}

export function toAstroObserver(observer: Observer): AstroObserver {
  return new AstroObserver(observer.latitude, observer.longitude, observer.elevationM);
}

/**
 * Where the Moon appears for `observer` at `instant` (topocentric, light-time and aberration
 * corrected). With `refraction`, every angle — az/alt and RA/Dec — is the refracted one.
 */
export function moonPosition(
  observer: Observer,
  instant: Date,
  options: { refraction: boolean },
): MoonPosition {
  const obs = toAstroObserver(observer);
  const eq = Equator(Body.Moon, instant, obs, true, true);
  const hor = Horizon(instant, obs, eq.ra, eq.dec, options.refraction ? 'normal' : undefined);
  return {
    azimuthDeg: hor.azimuth,
    altitudeDeg: hor.altitude,
    raHours: hor.ra,
    decDeg: hor.dec,
    distanceKm: eq.dist * KM_PER_AU,
  };
}
