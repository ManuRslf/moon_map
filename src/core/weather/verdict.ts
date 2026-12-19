import type { ViewingQuality } from '../astro/viewing';
import type { Clouds } from './types';

/** From this chance of a clear sky, the clouds are no worry; under the other, they win. */
export const CLEAR_ENOUGH = 0.6;
const CLOUDS_LIKELY = 0.3;

/** Worth looking (up), can't be sure (side), not worth it (down). */
export type Outlook = 'up' | 'side' | 'down';

export interface Verdict {
  outlook: Outlook;
  /** What keeps it from being up; `unknown`: no forecast for that time. */
  because: 'moon' | 'clouds' | 'daylight' | 'unknown' | null;
}

/** Is it a good time to see the Moon, given how it stands and the clouds (null: unknown)? */
export function outlookOf(quality: ViewingQuality, clouds: Clouds | null): Verdict {
  if (quality.quality === 'poor') return { outlook: 'down', because: 'moon' };
  if (!clouds) return { outlook: 'side', because: 'unknown' };
  if (clouds.clearChance < CLOUDS_LIKELY) return { outlook: 'down', because: 'clouds' };
  if (clouds.clearChance < CLEAR_ENOUGH) return { outlook: 'side', because: 'clouds' };
  if (quality.sky === 'day') return { outlook: 'side', because: 'daylight' };
  return { outlook: 'up', because: null };
}
