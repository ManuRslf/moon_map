import { Body, Equator, Horizon } from 'astronomy-engine';
import type { HorizonDirection, Observer } from '../types';
import { toAstroObserver } from './moon';

/** Where the Sun's centre is for `observer` at `instant`: geometric (airless), degrees. */
export function sunHorizon(observer: Observer, instant: Date): HorizonDirection {
  const obs = toAstroObserver(observer);
  const eq = Equator(Body.Sun, instant, obs, true, true);
  const hor = Horizon(instant, obs, eq.ra, eq.dec);
  return { azimuthDeg: hor.azimuth, altitudeDeg: hor.altitude };
}

/**
 * The Sun's geometric (airless) altitude of its centre for `observer` at `instant`, degrees.
 * Twilight limits (−0.833° sunrise, −6° civil) are defined on this geometric altitude.
 */
export function sunAltitude(observer: Observer, instant: Date): number {
  return sunHorizon(observer, instant).altitudeDeg;
}

/** The sky's brightness from the Sun's geometric altitude: sunrise/sunset and civil twilight. */
export type Sky = 'day' | 'twilight' | 'night';
/** Sunrise and sunset: the Sun's top edge on the horizon, with standard refraction. */
const SUNRISE_ALTITUDE_DEG = -0.833;
const CIVIL_TWILIGHT_DEG = -6;

export function skyOf(sunAltitudeDeg: number): Sky {
  if (sunAltitudeDeg > SUNRISE_ALTITUDE_DEG) return 'day';
  return sunAltitudeDeg > CIVIL_TWILIGHT_DEG ? 'twilight' : 'night';
}
