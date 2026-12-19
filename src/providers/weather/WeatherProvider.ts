import type { CloudSeries, LatticePoint, PlaceForecast } from '../../core/weather/types';

export interface WeatherProvider {
  /** The forecast for a place, with its uncertainty. Throws ProviderError, never partial data. */
  placeForecast: (
    latitude: number,
    longitude: number,
    signal?: AbortSignal,
  ) => Promise<PlaceForecast>;
  /** The expected cloud cover at each point, by id. Throws ProviderError, never part of a grid. */
  cloudGrid: (
    points: readonly LatticePoint[],
    signal?: AbortSignal,
  ) => Promise<Map<string, CloudSeries>>;
}
