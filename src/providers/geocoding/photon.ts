import { z } from 'zod';
import { cached, createTtlCache, type TtlCache } from '../cache/ttlCache';
import { fetchJson } from '../http';
import type { GeocodingProvider, Place } from './GeocodingProvider';

const DEFAULT_BASE_URL = 'https://photon.komoot.io/api/';
const RESULT_LIMIT = 8;
/** Public instance supports: default, de, en, fr. */
const LANGUAGE = 'en';
const DAY_MS = 86_400_000;

const featureSchema = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    name: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
  }),
});
const responseSchema = z.object({ features: z.array(featureSchema) });

function toPlace(feature: z.infer<typeof featureSchema>): Place {
  const { properties: p } = feature;
  const [longitude, latitude] = feature.geometry.coordinates;
  const parts = [p.name, p.city, p.state, p.country].filter(
    (part, i, all): part is string => Boolean(part) && all.indexOf(part) === i,
  );
  const name = parts[0] ?? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  const detail = parts.slice(1).join(', ');
  return {
    name,
    detail,
    label: detail ? `${name}, ${detail}` : name,
    latitude,
    longitude,
  };
}

/** Photon (komoot) geocoder. The public instance is for occasional searches: call on submit only. */
export function createPhotonGeocoder(
  options: { baseUrl?: string; fetchFn?: typeof fetch; cache?: TtlCache<Place[]> } = {},
): GeocodingProvider {
  const {
    baseUrl = DEFAULT_BASE_URL,
    fetchFn = globalThis.fetch.bind(globalThis),
    cache = createTtlCache<Place[]>({ name: 'photon', ttlMs: 30 * DAY_MS }),
  } = options;

  return {
    async search(query, signal) {
      const q = query.trim();
      if (!q) return [];
      return cached(cache, `${LANGUAGE}:${q.toLowerCase()}`, async () => {
        const url = new URL(baseUrl);
        url.search = new URLSearchParams({
          q,
          limit: String(RESULT_LIMIT),
          lang: LANGUAGE,
        }).toString();
        const { features } = await fetchJson(fetchFn, url, responseSchema, signal);
        // Results with identical labels are indistinguishable to the user: keep the first (best).
        const seen = new Set<string>();
        return features.map(toPlace).filter((place) => {
          if (seen.has(place.label)) return false;
          seen.add(place.label);
          return true;
        });
      });
    },
  };
}
