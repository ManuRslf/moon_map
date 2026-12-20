import { describe, expect, it } from 'vitest';
import { ProviderError } from '../errors';
// Fetched on 2026-12-20 from
// https://geocoding-api.open-meteo.com/v1/search?name=Paris&count=8&language=en&format=json
import parisFixture from './fixtures/open-meteo-paris.json';
import { json, stubFetch } from '../testing/stubFetch';
import { createOpenMeteoGeocoder } from './openMeteoGeocoding';

const result = (fields: Record<string, unknown>) => ({ latitude: 46, longitude: 7, ...fields });

describe('createOpenMeteoGeocoder', () => {
  it('maps Open-Meteo results to places with readable labels, best first', async () => {
    const { fetchFn } = stubFetch(() => json(parisFixture));
    const places = await createOpenMeteoGeocoder({ fetchFn }).search('Paris');
    expect(places).toHaveLength(8);
    expect(places[0]).toEqual({
      name: 'Paris',
      detail: 'Île-de-France Region, France',
      label: 'Paris, Île-de-France Region, France',
      latitude: 48.85341,
      longitude: 2.3488,
    });
    expect(places[1]?.label).toBe('Paris, Texas, United States');
  });

  it('leaves out missing, empty and repeated name parts', async () => {
    const body = {
      results: [
        result({ name: 'Matterhorn', admin1: '' }),
        result({ name: 'Berlin', admin1: 'Berlin', country: 'Germany' }),
      ],
    };
    const { fetchFn } = stubFetch(() => json(body));
    const places = await createOpenMeteoGeocoder({ fetchFn }).search('x');
    expect(places.map((p) => [p.name, p.detail, p.label])).toEqual([
      ['Matterhorn', '', 'Matterhorn'],
      ['Berlin', 'Germany', 'Berlin, Germany'],
    ]);
  });

  it('names a result without a name by its coordinates (never an empty label)', async () => {
    const body = { results: [result({ name: '', latitude: 48.85, longitude: 2.35 })] };
    const { fetchFn } = stubFetch(() => json(body));
    const [place] = await createOpenMeteoGeocoder({ fetchFn }).search('somewhere');
    expect(place?.label).toBe('48.8500, 2.3500');
  });

  it('keeps only the first of results with the same label (the user cannot tell them apart)', async () => {
    const montBlanc = { name: 'Mont Blanc', admin1: 'Auvergne-Rhône-Alpes', country: 'France' };
    const body = {
      results: [
        result({ ...montBlanc, latitude: 45.833 }),
        result({ ...montBlanc, latitude: 45.9 }),
      ],
    };
    const { fetchFn } = stubFetch(() => json(body));
    const places = await createOpenMeteoGeocoder({ fetchFn }).search('Mont Blanc');
    expect(places).toHaveLength(1);
    expect(places[0]?.latitude).toBe(45.833);
  });

  it('returns [] when nothing matches (the answer then has no results field)', async () => {
    const { fetchFn } = stubFetch(() => json({ generationtime_ms: 0.12 }));
    expect(await createOpenMeteoGeocoder({ fetchFn }).search('xqzvqzxq')).toEqual([]);
  });

  it('sends the trimmed query, a result limit, the language and the format', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    await createOpenMeteoGeocoder({ fetchFn }).search('  Paris  ');
    expect(calls[0]?.href).toMatch(/^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?/);
    expect(calls[0]?.searchParams.get('name')).toBe('Paris');
    expect(calls[0]?.searchParams.get('count')).toBe('8');
    expect(calls[0]?.searchParams.get('language')).toBe('en');
    expect(calls[0]?.searchParams.get('format')).toBe('json');
  });

  it('returns [] for a blank query without calling the API', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    expect(await createOpenMeteoGeocoder({ fetchFn }).search('   ')).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('serves a repeated query from the cache', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    const geocoder = createOpenMeteoGeocoder({ fetchFn });
    await geocoder.search('Paris');
    await geocoder.search('paris ');
    expect(calls).toHaveLength(1);
  });

  it('turns an HTTP error into ProviderError("http")', async () => {
    const { fetchFn } = stubFetch(() =>
      json({ error: true, reason: 'Parameter count must be between 1 and 100.' }, 400),
    );
    await expect(createOpenMeteoGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      name: 'ProviderError',
      kind: 'http',
    });
  });

  it('turns a schema-violating body into ProviderError("invalid-response")', async () => {
    const { fetchFn } = stubFetch(() => json({ results: [{ name: 'Paris', latitude: 'x' }] }));
    await expect(createOpenMeteoGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('turns a non-JSON body into ProviderError("invalid-response")', async () => {
    const { fetchFn } = stubFetch(() => new Response('<html>oops</html>', { status: 200 }));
    await expect(createOpenMeteoGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('turns a network failure into ProviderError("network")', async () => {
    const fetchFn = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    const error: unknown = await createOpenMeteoGeocoder({ fetchFn })
      .search('Paris')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ kind: 'network' });
  });

  it('reports an aborted request as ProviderError("aborted")', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchFn = (() =>
      Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))) as typeof fetch;
    await expect(
      createOpenMeteoGeocoder({ fetchFn }).search('Paris', controller.signal),
    ).rejects.toMatchObject({ kind: 'aborted' });
  });
});
