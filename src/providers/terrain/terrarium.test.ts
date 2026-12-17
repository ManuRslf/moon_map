import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../../core/alps/terrain';
import { createTtlCache } from '../cache/ttlCache';
import { ProviderError } from '../errors';
import { stubFetch } from '../testing/stubFetch';
import { createTerrariumTerrain, decodeTerrarium } from './terrarium';

const BASE = 'https://tiles.example/terrarium';
const KEY = { z: 9, x: 266, y: 180 };

/** RGBA pixels for a tile, every pixel the given colour. */
function solid(r: number, g: number, b: number, pixels = TILE_SIZE * TILE_SIZE): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(pixels * 4);
  for (let k = 0; k < pixels; k += 1) rgba.set([r, g, b, 255], k * 4);
  return rgba;
}

function terrain(respond: (url: URL) => Response | Promise<Response>, decoded = solid(128, 0, 0)) {
  const { fetchFn, calls } = stubFetch(respond);
  const provider = createTerrariumTerrain({
    baseUrl: BASE,
    fetchFn,
    decodeImage: () => Promise.resolve(decoded),
    cache: createTtlCache<Float32Array>({ name: 'terrain-test', ttlMs: 60_000, persist: false }),
  });
  return { provider, calls };
}

const png = () => new Response(new Blob([new Uint8Array([137, 80, 78, 71])]), { status: 200 });

async function failure(promise: Promise<unknown>): Promise<ProviderError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ProviderError) return error;
    throw error;
  }
  throw new Error('expected a ProviderError');
}

describe('decodeTerrarium', () => {
  it('follows the documented example: rgb(137, 219, 68) is 2523.265625 m', () => {
    expect(decodeTerrarium(solid(137, 219, 68, 1))[0]).toBe(2523.265625);
  });

  it('reads sea level and below', () => {
    expect([...decodeTerrarium(solid(128, 0, 0, 2))]).toEqual([0, 0]);
    expect(decodeTerrarium(solid(127, 255, 0, 1))[0]).toBe(-1);
  });
});

describe('createTerrariumTerrain', () => {
  it('requests z/x/y.png under the base URL and decodes it', async () => {
    const { provider, calls } = terrain(png);
    const heights = await provider.tile(KEY);
    expect(calls.map(String)).toEqual([`${BASE}/9/266/180.png`]);
    expect(heights).toHaveLength(TILE_SIZE * TILE_SIZE);
    expect(heights[0]).toBe(0);
  });

  it('keeps tiles: the second request for the same tile does not fetch', async () => {
    const { provider, calls } = terrain(png);
    await provider.tile(KEY);
    await provider.tile(KEY);
    expect(calls).toHaveLength(1);
  });

  it('turns an HTTP error into a ProviderError "http"', async () => {
    const { provider } = terrain(() => new Response('missing', { status: 404 }));
    expect((await failure(provider.tile(KEY))).kind).toBe('http');
  });

  it('turns a network failure into "network" and a cancel into "aborted"', async () => {
    const { provider } = terrain(() => Promise.reject(new TypeError('offline')));
    expect((await failure(provider.tile(KEY))).kind).toBe('network');

    const controller = new AbortController();
    controller.abort();
    const aborted = terrain(() =>
      Promise.reject(new DOMException('The operation was aborted.', 'AbortError')),
    );
    expect((await failure(aborted.provider.tile(KEY, controller.signal))).kind).toBe('aborted');
  });

  it('rejects an image of the wrong size as "invalid-response"', async () => {
    const { provider } = terrain(png, solid(128, 0, 0, 10));
    expect((await failure(provider.tile(KEY))).kind).toBe('invalid-response');
  });

  it('rejects an image that fails to decode as "invalid-response"', async () => {
    const { fetchFn } = stubFetch(png);
    const provider = createTerrariumTerrain({
      baseUrl: BASE,
      fetchFn,
      decodeImage: () => Promise.reject(new Error('not a PNG')),
      cache: createTtlCache<Float32Array>({ name: 'terrain-test', ttlMs: 60_000, persist: false }),
    });
    expect((await failure(provider.tile(KEY))).kind).toBe('invalid-response');
  });
});
