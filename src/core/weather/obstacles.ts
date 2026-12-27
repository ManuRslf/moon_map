import { CLEAR_BELOW } from './clouds';
import type { Layers } from './types';

/** Fog, in a weather forecast, is when one sees less far than this. */
const FOG_BELOW_M = 1000;

export type Weather = 'fog' | 'rain' | 'snow' | 'storm';

/** What a WMO weather code says is in the air; null for clouds alone, or no code. */
export function weatherOf(code: number | null): Weather | null {
  if (code === null) return null;
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  return code >= 95 && code <= 99 ? 'storm' : null;
}

/** Fog, by its code or by how far one sees; heavy snow or rain hides the view too, but isn't fog. */
export function isFoggy({ code, visibilityM }: Layers): boolean {
  const weather = weatherOf(code);
  return (
    weather === 'fog' || (weather === null && visibilityM !== null && visibilityM < FOG_BELOW_M)
  );
}

/** Clouds high up and hardly any below: the Moon often shines through them. */
export function onlyThinClouds({ low, mid, high, code }: Layers): boolean {
  if (low === null || mid === null || high === null) return false;
  return high >= CLEAR_BELOW && low < CLEAR_BELOW && mid < CLEAR_BELOW && weatherOf(code) === null;
}
