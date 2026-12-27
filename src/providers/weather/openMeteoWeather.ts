import { z } from 'zod';
import {
  NO_COVER,
  type CloudSeries,
  type Hourly,
  type LatticePoint,
  type PlaceForecast,
} from '../../core/weather/types';
import { cached, createTtlCache, type TtlCache } from '../cache/ttlCache';
import { ProviderError } from '../errors';
import { fetchJson } from '../http';
import type { WeatherProvider } from './WeatherProvider';

const FORECAST = 'https://api.open-meteo.com';
const ENSEMBLE = 'https://ensemble-api.open-meteo.com';
/** The models run every 6 hours and arrive hours later. */
export const FORECAST_TTL_MS = 3 * 3_600_000;
/** Raise it when `PlaceForecast` changes: what a browser kept from before no longer fits. */
const PLACE_VERSION = 2;

const COMMON = { forecast_days: '16', timeformat: 'unixtime', timezone: 'GMT' };

const times = z.array(z.number()).min(1);
const hourly = z.array(z.number().nullable());
const sameLength = (value: Record<string, unknown[]>) =>
  Object.values(value).every((series) => series.length === value.time?.length);

/** `cloud_cover` is the control run, `cloud_cover_member01`… the others. */
const membersSchema = z.object({
  hourly: z.object({ time: times, cloud_cover: hourly }).catchall(hourly).refine(sameLength),
});
const forecastSchema = z.object({
  hourly: z
    .object({
      time: times,
      cloud_cover_low: hourly,
      cloud_cover_mid: hourly,
      cloud_cover_high: hourly,
      precipitation: hourly,
      visibility: hourly,
      weather_code: hourly,
    })
    .refine(sameLength),
});
const pointSchema = z.object({
  hourly: z.object({ time: times, cloud_cover: hourly }).refine(sameLength),
});
/** One point comes as it is, several as a list. */
const gridSchema = z.union([z.array(pointSchema), pointSchema.transform((point) => [point])]);
const metaSchema = z.object({ last_run_initialisation_time: z.number() });

function endpoint(base: string, path: string, params: Record<string, string> = {}): URL {
  const url = new URL(path, base);
  url.search = new URLSearchParams(params).toString();
  return url;
}

const toSeries = ({
  hourly: { time, cloud_cover },
}: z.output<typeof pointSchema>): CloudSeries => ({
  startMs: (time[0] ?? 0) * 1000,
  cover: Uint8Array.from(cloud_cover, (value) =>
    value === null ? NO_COVER : Math.min(100, Math.max(0, Math.round(value))),
  ),
});

/**
 * Weather from Open-Meteo, ECMWF models: 51 runs of the 25 km ensemble for the clouds and their
 * uncertainty, the 9 km forecast for the layers. Free for non-commercial use, 600 calls a minute
 * (a grid point counts as one, the 51 runs of a place as six): everything is kept for 3 hours.
 */
export function createOpenMeteoWeather(
  options: {
    fetchFn?: typeof fetch;
    placeCache?: TtlCache<PlaceForecast>;
    pointCache?: TtlCache<CloudSeries>;
  } = {},
): WeatherProvider {
  const {
    fetchFn = globalThis.fetch.bind(globalThis),
    placeCache = createTtlCache<PlaceForecast>({
      name: 'weather-place',
      ttlMs: FORECAST_TTL_MS,
      maxMemory: 8,
    }),
    pointCache = createTtlCache<CloudSeries>({
      name: 'weather-grid',
      ttlMs: FORECAST_TTL_MS,
      maxMemory: 2000,
    }),
  } = options;

  // One quota for all of it: once it is used up, nothing is asked for until it is back.
  let refused: ProviderError | undefined;
  const ask: typeof fetchJson = async (...request) => {
    if (refused?.retryAt && Date.now() < refused.retryAt.getTime()) throw refused;
    try {
      return await fetchJson(...request);
    } catch (error) {
      if (error instanceof ProviderError && error.retryAt) refused = error;
      throw error;
    }
  };

  const runTime = async (base: string, model: string, signal?: AbortSignal) => {
    const url = endpoint(base, `/data/${model}/static/meta.json`);
    const { last_run_initialisation_time } = await ask(fetchFn, url, metaSchema, signal);
    return new Date(last_run_initialisation_time * 1000);
  };

  return {
    placeForecast(latitude, longitude, signal) {
      // 2 decimals, about 1 km: far finer than the models.
      const place = { latitude: latitude.toFixed(2), longitude: longitude.toFixed(2) };
      const key = `${PLACE_VERSION}:${place.latitude},${place.longitude}`;
      return cached(placeCache, key, async () => {
        const [runs, forecast, runAt, layersRunAt] = await Promise.all([
          ask(
            fetchFn,
            endpoint(ENSEMBLE, '/v1/ensemble', {
              ...place,
              hourly: 'cloud_cover',
              models: 'ecmwf_ifs025',
              ...COMMON,
            }),
            membersSchema,
            signal,
          ),
          ask(
            fetchFn,
            endpoint(FORECAST, '/v1/forecast', {
              ...place,
              hourly:
                'cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation,visibility,weather_code',
              models: 'ecmwf_ifs',
              ...COMMON,
            }),
            forecastSchema,
            signal,
          ),
          runTime(ENSEMBLE, 'ecmwf_ifs025_ensemble', signal),
          runTime(FORECAST, 'ecmwf_ifs', signal),
        ]);

        const { time, ...members } = runs.hourly;
        const layers = forecast.hourly;
        // The two can start on different days when asked around midnight UTC: match the hours.
        const at = new Map(layers.time.map((seconds, k) => [seconds, k]));
        const aligned = (series: Hourly) =>
          time.map((seconds) => series[at.get(seconds) ?? -1] ?? null);
        return {
          hours: time.map((seconds) => seconds * 1000),
          members: Object.values(members),
          layers: {
            low: aligned(layers.cloud_cover_low),
            mid: aligned(layers.cloud_cover_mid),
            high: aligned(layers.cloud_cover_high),
            rainMm: aligned(layers.precipitation),
            visibilityM: aligned(layers.visibility),
            code: aligned(layers.weather_code),
          },
          runAt,
          layersRunAt,
        };
      });
    },

    async cloudGrid(points, signal) {
      const grid = new Map<string, CloudSeries>();
      const missing: LatticePoint[] = [];
      const kept = await Promise.all(points.map(({ id }) => pointCache.get(id)));
      points.forEach((point, k) => {
        const series = kept[k];
        if (series) grid.set(point.id, series);
        else missing.push(point);
      });
      if (missing.length === 0) return grid;

      const url = endpoint(ENSEMBLE, '/v1/ensemble', {
        latitude: missing.map((point) => point.latitude.toFixed(4)).join(','),
        longitude: missing.map((point) => point.longitude.toFixed(4)).join(','),
        hourly: 'cloud_cover',
        models: 'ecmwf_ifs025_ensemble_mean',
        cell_selection: 'nearest',
        ...COMMON,
      });
      const answer = await ask(fetchFn, url, gridSchema, signal);
      if (answer.length !== missing.length) {
        throw new ProviderError(
          'invalid-response',
          `${url.host} answered for ${answer.length} points, not ${missing.length}`,
        );
      }
      answer.forEach((point, k) => {
        const id = missing[k]?.id;
        if (id === undefined) return;
        const series = toSeries(point);
        grid.set(id, series);
        void pointCache.set(id, series);
      });
      return grid;
    },
  };
}
