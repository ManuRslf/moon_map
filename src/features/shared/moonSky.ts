import { useAppStore } from '../../app/store';
import { moonSkyAt, type MoonSky } from './moonSkyAt';
import { useTimeZone } from './useTimeZone';

/** The Moon for the store's observer, instant and refraction setting — shared by all features. */
export function useMoonSky(): MoonSky {
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  return moonSkyAt(observer, instant, refraction, useTimeZone());
}
