import type { ViewingQuality } from '../astro/viewing';
import { isFoggy, onlyThinClouds } from './obstacles';
import type { Clouds, Layers } from './types';

/** From this chance of a clear sky, the clouds are no worry; under the other, they win. */
export const CLEAR_ENOUGH = 0.6;
const CLOUDS_LIKELY = 0.3;

/** Worth looking (up), can't be sure (side), not worth it (down). */
export type Outlook = 'up' | 'side' | 'down';

export interface Verdict {
  outlook: Outlook;
  /** What keeps it from being up; `unknown`: no forecast for that time. */
  because: 'moon' | 'fog' | 'thin clouds' | 'clouds' | 'daylight' | 'unknown' | null;
}

/**
 * Is it a good time to see the Moon, given how it stands and the weather (null: unknown)? The
 * chance of a clear sky decides; the layers, a single forecast, say what is in the way. Fog lies
 * under a clear sky too, and thin clouds alone never rule the Moon out.
 */
export function outlookOf(
  quality: ViewingQuality,
  clouds: Clouds | null,
  layers: Layers | null,
): Verdict {
  if (quality.quality === 'poor') return { outlook: 'down', because: 'moon' };
  if (!clouds) return { outlook: 'side', because: 'unknown' };
  const outlook = clouds.clearChance < CLOUDS_LIKELY ? 'down' : 'side';
  if (layers && isFoggy(layers)) return { outlook, because: 'fog' };
  if (clouds.clearChance < CLEAR_ENOUGH) {
    if (layers && onlyThinClouds(layers)) return { outlook: 'side', because: 'thin clouds' };
    return { outlook, because: 'clouds' };
  }
  if (quality.sky === 'day') return { outlook: 'side', because: 'daylight' };
  return { outlook: 'up', because: null };
}
