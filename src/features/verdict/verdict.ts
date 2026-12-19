import {
  nextGoodTime,
  viewingSearchStart,
  type GoodTime,
  type PoorReason,
  type ViewingQuality,
} from '../../core/astro/viewing';
import type { Observer } from '../../core/types';
import { cloudsAt } from '../../core/weather/clouds';
import type { Clouds, PlaceForecast } from '../../core/weather/types';
import { CLEAR_ENOUGH, type Verdict } from '../../core/weather/verdict';
import { directionWord, formatDegrees, formatPercent } from '../shared/format';

/** The last search, reused while the user scrubs. */
let last: {
  key: string;
  forecast: PlaceForecast | null;
  firstMs: number;
  found: GoodTime | null;
} | null = null;

/**
 * `nextGoodTime` under the forecast clouds (null: unknown), remembered across slider steps. The
 * search depends on the start only through its first 10-minute mark, so starts in the same 10
 * minutes share an answer (null included). A great answer is the first great time after the last
 * start, so a later start up to it gets the same answer. A good one is not: a later start
 * searches further ahead and may reach a great one.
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
    return clouds && clouds.clearChance >= CLEAR_ENOUGH;
  });
  last = { key, forecast, firstMs, found };
  return found;
}

// Whole degrees and percent: a sentence, not a readout (the Moon panel has the decimals).
export const clearSky = ({ clearChance }: Clouds) =>
  `${formatPercent(clearChance, 0)} chance of clear sky`;

/** One decimal here: rounded, 4.6° would read "only 5°", the very limit it fails. */
function poorText(reason: PoorReason, altitudeDeg: number, fraction: number): string {
  switch (reason) {
    case 'below':
      return 'It is below the horizon';
    case 'low':
      return `It is only ${formatDegrees(altitudeDeg)} above the horizon`;
    case 'thin':
      return `It is only ${formatPercent(fraction)} lit`;
  }
}

/** The verdict in words: what to expect, then why. `unknown` says why there are no clouds. */
export function verdictText(input: {
  quality: ViewingQuality;
  verdict: Verdict;
  clouds: Clouds | null;
  unknown: string;
  altitudeDeg: number;
  azimuthDeg: number;
  illuminatedFraction: number;
}): { headline: string; detail: string } {
  const { quality, verdict, clouds, altitudeDeg, azimuthDeg, illuminatedFraction } = input;
  if (quality.quality === 'poor') {
    return {
      headline: 'Poor time to see the Moon',
      detail: poorText(quality.reason, altitudeDeg, illuminatedFraction),
    };
  }
  if (clouds && verdict.outlook === 'down') {
    return { headline: 'Poor time: clouds are likely', detail: clearSky(clouds) };
  }
  const where = `${formatDegrees(altitudeDeg, 0)} up in the ${directionWord(azimuthDeg)}`;
  const detail = `${where}, ${formatPercent(illuminatedFraction, 0)} lit · ${
    clouds ? clearSky(clouds) : input.unknown
  }`;
  const day = quality.sky === 'day';
  const when = day
    ? 'Visible in daylight'
    : `${quality.quality === 'great' ? 'Great' : 'Good'} ${quality.sky === 'night' ? 'night' : 'time'}`;
  if (verdict.because === 'clouds') {
    return { headline: `${when}, if the clouds hold off`, detail };
  }
  if (verdict.because === 'unknown') return { headline: `${when}, if the sky is clear`, detail };
  if (day) return { headline: 'The Moon is up in daylight, pale but visible', detail };
  return { headline: `${when} to see the Moon`, detail };
}
