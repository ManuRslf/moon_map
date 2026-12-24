import { Body, Equator, Horizon } from 'astronomy-engine';
import type { Observer } from '../types';
import { toAstroObserver } from './moon';

/**
 * The Sun's geometric (airless) altitude of its centre for `observer` at `instant`, degrees.
 * Twilight limits (−0.833° sunrise, −6° civil) are defined on this geometric altitude.
 */
export function sunAltitude(observer: Observer, instant: Date): number {
  const obs = toAstroObserver(observer);
  const eq = Equator(Body.Sun, instant, obs, true, true);
  return Horizon(instant, obs, eq.ra, eq.dec).altitude;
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
