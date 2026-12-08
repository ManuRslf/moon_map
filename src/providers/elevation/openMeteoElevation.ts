import { z } from 'zod';
import { cached, createTtlCache, type TtlCache } from '../cache/ttlCache';
import { fetchJson } from '../http';
import type { ElevationProvider } from './ElevationProvider';

const DEFAULT_BASE_URL = 'https://api.open-meteo.com/v1/elevation';
const YEAR_MS = 365 * 86_400_000;

const responseSchema = z.object({ elevation: z.tuple([z.number()]) });

/** Open-Meteo Elevation API (Copernicus DEM GLO-90, 90 m). Free tier: non-commercial use. */
export function createOpenMeteoElevation(
  options: { baseUrl?: string; fetchFn?: typeof fetch; cache?: TtlCache<number> } = {},
): ElevationProvider {
  const {
    baseUrl = DEFAULT_BASE_URL,
    fetchFn = globalThis.fetch.bind(globalThis),
    cache = createTtlCache<number>({ name: 'elevation', ttlMs: YEAR_MS }),
  } = options;

  return {
    elevationAt(latitude, longitude, signal) {
      // 4 decimals ≈ 11 m: far finer than the 90 m DEM.
      const [lat, lon] = [latitude.toFixed(4), longitude.toFixed(4)];
      return cached(cache, `${lat},${lon}`, async () => {
        const url = new URL(baseUrl);
        url.search = new URLSearchParams({ latitude: lat, longitude: lon }).toString();
        const { elevation } = await fetchJson(fetchFn, url, responseSchema, signal);
        return elevation[0];
      });
    },
  };
}
