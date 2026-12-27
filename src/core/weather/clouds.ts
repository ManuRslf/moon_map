import type { Clouds, Hourly, Layers, PlaceForecast } from './types';

export const HOUR_MS = 3_600_000;
/** A clear sky has less cloud than this, percent. */
export const CLEAR_BELOW = 30;

/** Index of the hour nearest to `time`, or null when the forecast doesn't reach it. */
function hourIndex(hours: readonly number[], time: Date): number | null {
  const [first] = hours;
  if (first === undefined) return null;
  const index = Math.round((time.getTime() - first) / HOUR_MS);
  return index >= 0 && index < hours.length ? index : null;
}

/** The smallest value with at least `share` of the (ascending) values at or below it. */
const percentile = (sorted: readonly number[], share: number) =>
  sorted[Math.max(0, Math.ceil(share * sorted.length - 1e-9) - 1)] ?? 0;

/** The clouds at the hour nearest to `time`; null when there is no forecast for it. */
export function cloudsAt(forecast: PlaceForecast, time: Date): Clouds | null {
  const index = hourIndex(forecast.hours, time);
  if (index === null) return null;
  const cover = forecast.members
    .map((run) => run[index] ?? null)
    .filter((value) => value !== null)
    .sort((a, b) => a - b);
  if (cover.length === 0) return null;
  return {
    clearChance: cover.filter((value) => value < CLEAR_BELOW).length / cover.length,
    median: percentile(cover, 0.5),
    low10: percentile(cover, 0.1),
    high90: percentile(cover, 0.9),
  };
}

/** The layers, rain, visibility and weather at the hour nearest to `time`; null: no forecast. */
export function layersAt(forecast: PlaceForecast, time: Date): Layers | null {
  const index = hourIndex(forecast.hours, time);
  if (index === null) return null;
  const at = (series: Hourly) => series[index] ?? null;
  const { low, mid, high, rainMm, visibilityM, code } = forecast.layers;
  const layers: Layers = {
    low: at(low),
    mid: at(mid),
    high: at(high),
    rainMm: at(rainMm),
    visibilityM: at(visibilityM),
    code: at(code),
  };
  return Object.values(layers).every((value) => value === null) ? null : layers;
}
