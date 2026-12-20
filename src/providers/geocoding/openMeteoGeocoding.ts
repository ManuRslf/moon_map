import { z } from 'zod';
import { cached, createTtlCache, type TtlCache } from '../cache/ttlCache';
import { fetchJson } from '../http';
import type { GeocodingProvider, Place } from './GeocodingProvider';

const DEFAULT_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const RESULT_LIMIT = 8;
const LANGUAGE = 'en';
const DAY_MS = 86_400_000;

const resultSchema = z.object({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  admin1: z.string().optional(),
  country: z.string().optional(),
});
/** With no match the answer has no `results` at all. */
const responseSchema = z.object({ results: z.array(resultSchema).optional() });

function toPlace(result: z.infer<typeof resultSchema>): Place {
  const { latitude, longitude } = result;
  const parts = [result.name, result.admin1, result.country].filter(
    (part, i, all): part is string => Boolean(part) && all.indexOf(part) === i,
  );
  const name = parts[0] ?? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  const detail = parts.slice(1).join(', ');
  return { name, detail, label: detail ? `${name}, ${detail}` : name, latitude, longitude };
}

/**
 * Open-Meteo Geocoding API (GeoNames: towns, villages, mountains, postcodes; no street
 * addresses). Free tier: non-commercial use. Called on submit only.
 */
export function createOpenMeteoGeocoder(
  options: { baseUrl?: string; fetchFn?: typeof fetch; cache?: TtlCache<Place[]> } = {},
): GeocodingProvider {
  const {
    baseUrl = DEFAULT_BASE_URL,
    fetchFn = globalThis.fetch.bind(globalThis),
    cache = createTtlCache<Place[]>({ name: 'places', ttlMs: 30 * DAY_MS }),
  } = options;

  return {
    async search(query, signal) {
      const q = query.trim();
      if (!q) return [];
      return cached(cache, `${LANGUAGE}:${q.toLowerCase()}`, async () => {
        const url = new URL(baseUrl);
        url.search = new URLSearchParams({
          name: q,
          count: String(RESULT_LIMIT),
          language: LANGUAGE,
          format: 'json',
        }).toString();
        const { results = [] } = await fetchJson(fetchFn, url, responseSchema, signal);
        // Results with identical labels are indistinguishable to the user: keep the first (best).
        const seen = new Set<string>();
        return results.map(toPlace).filter((place) => {
          if (seen.has(place.label)) return false;
          seen.add(place.label);
          return true;
        });
      });
    },
  };
}
