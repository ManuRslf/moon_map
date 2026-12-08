import { describe, expect, it } from 'vitest';
import { ProviderError } from '../errors';
import parisFixture from './fixtures/photon-paris.json';
import { json, stubFetch } from '../testing/stubFetch';
import { createPhotonGeocoder } from './photon';

describe('createPhotonGeocoder', () => {
  it('maps Photon features to places with readable labels', async () => {
    const { fetchFn } = stubFetch(() => json(parisFixture));
    const places = await createPhotonGeocoder({ fetchFn }).search('Paris');
    // The fixture's city and district features share one label: only the first is kept.
    expect(places).toHaveLength(2);
    expect(places[0]).toEqual({
      name: 'Paris',
      detail: 'Île-de-France, France',
      label: 'Paris, Île-de-France, France',
      latitude: 48.8534951,
      longitude: 2.3483915,
    });
    expect(places[1]?.label).toBe('Paris, Texas, United States');
  });

  it('names a feature without any name parts by its coordinates (never an empty label)', async () => {
    const bare = {
      features: [{ geometry: { coordinates: [2.35, 48.85] }, properties: {} }],
    };
    const { fetchFn } = stubFetch(() => json(bare));
    const [place] = await createPhotonGeocoder({ fetchFn }).search('somewhere');
    expect(place).toEqual({
      name: '48.8500, 2.3500',
      detail: '',
      label: '48.8500, 2.3500',
      latitude: 48.85,
      longitude: 2.35,
    });
  });

  it('sends the trimmed query, a result limit and the language', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    await createPhotonGeocoder({ fetchFn }).search('  Paris  ');
    expect(calls[0]?.searchParams.get('q')).toBe('Paris');
    expect(calls[0]?.searchParams.get('limit')).toBe('8');
    expect(calls[0]?.searchParams.get('lang')).toBe('en');
  });

  it('returns [] for a blank query without calling the API', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    expect(await createPhotonGeocoder({ fetchFn }).search('   ')).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('serves a repeated query from the cache', async () => {
    const { fetchFn, calls } = stubFetch(() => json(parisFixture));
    const geocoder = createPhotonGeocoder({ fetchFn });
    await geocoder.search('Paris');
    await geocoder.search('paris ');
    expect(calls).toHaveLength(1);
  });

  it('turns an HTTP error into ProviderError("http")', async () => {
    const { fetchFn } = stubFetch(() => json({ message: 'down' }, 500));
    await expect(createPhotonGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      name: 'ProviderError',
      kind: 'http',
    });
  });

  it('turns a schema-violating body into ProviderError("invalid-response")', async () => {
    const { fetchFn } = stubFetch(() => json({ features: [{ geometry: { coordinates: 'x' } }] }));
    await expect(createPhotonGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('turns a non-JSON body into ProviderError("invalid-response")', async () => {
    const { fetchFn } = stubFetch(() => new Response('<html>oops</html>', { status: 200 }));
    await expect(createPhotonGeocoder({ fetchFn }).search('Paris')).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('turns a network failure into ProviderError("network")', async () => {
    const fetchFn = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    const error: unknown = await createPhotonGeocoder({ fetchFn })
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
      createPhotonGeocoder({ fetchFn }).search('Paris', controller.signal),
    ).rejects.toMatchObject({ kind: 'aborted' });
  });
});
