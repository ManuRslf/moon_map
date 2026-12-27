import {
  nextGoodTime,
  viewingSearchStart,
  type GoodTime,
  type PoorReason,
  type ViewingQuality,
} from '../../core/astro/viewing';
import type { Observer } from '../../core/types';
import { cloudsAt, layersAt } from '../../core/weather/clouds';
import { isFoggy } from '../../core/weather/obstacles';
import type { Clouds, PlaceForecast } from '../../core/weather/types';
import { CLEAR_ENOUGH, type Verdict } from '../../core/weather/verdict';
import { formatPercent } from '../shared/format';

/** The last search, reused while the user scrubs. */
let last: {
  key: string;
  forecast: PlaceForecast | null;
  firstMs: number;
  found: GoodTime | null;
} | null = null;

/**
 * `nextGoodTime` under the forecast clouds and fog (null: unknown), remembered across slider
 * steps. The search depends on the start only through its first 10-minute mark, so starts in the
 * same 10 minutes share an answer (null included). A great answer is the first great time after
 * the last start, so a later start up to it gets the same answer. A good one is not: a later
 * start searches further ahead and may reach a great one.
 */
export function cachedNextGoodTime(
  observer: Observer,
  from: Date,
  refraction: boolean,
  forecast: PlaceForecast | null,
): GoodTime | null {
  const key = `${observer.latitude},${observer.longitude},${observer.elevationM},${refraction}`;
  const firstMs = viewingSearchStart(from);
  if (
    last?.key === key &&
    last.forecast === forecast &&
    (firstMs === last.firstMs ||
      (last.found?.quality === 'great' &&
        firstMs > last.firstMs &&
        firstMs <= last.found.time.getTime()))
  ) {
    return last.found;
  }
  const found = nextGoodTime(observer, from, refraction, (time) => {
    const clouds = forecast && cloudsAt(forecast, time);
    if (!clouds) return null;
    const layers = layersAt(forecast, time);
    return clouds.clearChance >= CLEAR_ENOUGH && !(layers && isFoggy(layers));
  });
  last = { key, forecast, firstMs, found };
  return found;
}

// Whole percent: a sentence, not a readout.
export const clearSky = ({ clearChance }: Clouds) =>
  `${formatPercent(clearChance, 0)} chance of clear sky`;

const POOR: Record<PoorReason, string> = {
  below: 'The Moon is not up',
  low: 'The Moon is too low',
  thin: 'The Moon is too thin',
};

/**
 * The verdict in a few plain words, and the chance of a clear sky under it (null when the Moon
 * itself is the reason: the headline says it all). `unknown` says why there are no clouds.
 */
export function verdictText({
  quality,
  verdict,
  clouds,
  unknown,
}: {
  quality: ViewingQuality;
  verdict: Verdict;
  clouds: Clouds | null;
  unknown: string;
}): { headline: string; detail: string | null } {
  if (quality.quality === 'poor') return { headline: POOR[quality.reason], detail: null };
  const day = quality.sky === 'day';
  const time = quality.quality === 'great' ? 'Great time' : 'Good time';
  if (!clouds) {
    return { headline: `${day ? 'Visible' : time} if the sky is clear`, detail: unknown };
  }
  const detail = clearSky(clouds);
  if (verdict.because === 'fog') {
    const down = verdict.outlook === 'down';
    // The fog lies under that sky.
    return {
      headline: down ? 'Probably too foggy' : 'Fog may hide the Moon',
      detail: `${detail} above`,
    };
  }
  if (verdict.because === 'thin clouds')
    return { headline: 'Thin clouds may dim the Moon', detail };
  if (verdict.outlook === 'down') return { headline: 'Probably too cloudy', detail };
  if (verdict.because === 'clouds') return { headline: 'Clouds may hide the Moon', detail };
  if (day) return { headline: 'Visible but pale in daylight', detail };
  return { headline: `${time} to see the Moon`, detail };
}
