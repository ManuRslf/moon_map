/** Test support only — never import from production code. */
import type { Observer } from '../../../core/types';
import { moonSkyAt, type MoonSky } from '../moonSkyAt';

export const PARIS: Observer = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
export const TROMSO: Observer = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };

/** The sky `useMoonSky` would give for this place and time, without refraction by default. */
export function skyAt(
  observer: Observer,
  iso: string,
  timeZone: string,
  refraction = false,
): MoonSky {
  return moonSkyAt(observer, new Date(iso), refraction, timeZone);
}
