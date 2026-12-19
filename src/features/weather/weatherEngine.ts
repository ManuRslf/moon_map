import type { PlaceForecast } from '../../core/weather/types';
import { ProviderError } from '../../providers/errors';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { MAX_AGE_MS, RETRY_AFTER_MS } from '../shared/forecastRefresh';

/** The weather forecast for the place. */
export type WeatherState =
  { status: 'loading' | 'failed' } | { status: 'ready'; forecast: PlaceForecast };

interface Place {
  latitude: number;
  longitude: number;
}

/**
 * Keeps the place's forecast up to date. A new place drops the old one's request and answer. A
 * failure is tried again by a later update, never before a used-up quota allows requests; a
 * refresh that fails keeps the forecast it had.
 */
export function createWeatherEngine(deps: {
  weather: WeatherProvider;
  onState: (state: WeatherState) => void;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  let placeKey: string | undefined;
  let running: AbortController | undefined;
  let loadedAt: number | undefined;
  /** No request before this. */
  let holdUntil = 0;
  let quotaUntil = 0;

  return {
    update({ latitude, longitude }: Place): void {
      const key = `${latitude},${longitude}`;
      if (key !== placeKey) {
        placeKey = key;
        running?.abort();
        running = undefined;
        loadedAt = undefined;
        holdUntil = quotaUntil;
        deps.onState({ status: now() < holdUntil ? 'failed' : 'loading' });
      }
      const fresh = loadedAt !== undefined && now() - loadedAt < MAX_AGE_MS;
      if (running || fresh || now() < holdUntil) return;
      const own = new AbortController();
      running = own;
      deps.weather.placeForecast(latitude, longitude, own.signal).then(
        (forecast) => {
          if (own.signal.aborted) return;
          running = undefined;
          loadedAt = now();
          deps.onState({ status: 'ready', forecast });
        },
        (error: unknown) => {
          if (own.signal.aborted) return;
          running = undefined;
          if (error instanceof ProviderError && error.retryAt) {
            quotaUntil = error.retryAt.getTime();
          }
          holdUntil = Math.max(now() + RETRY_AFTER_MS, quotaUntil);
          if (loadedAt === undefined) deps.onState({ status: 'failed' });
        },
      );
    },
    dispose(): void {
      running?.abort();
      running = undefined;
      placeKey = undefined;
    },
  };
}
