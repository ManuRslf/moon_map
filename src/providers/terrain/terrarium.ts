import { TILE_SIZE, tileId } from '../../core/alps/terrain';
import { cached, createTtlCache, type TtlCache } from '../cache/ttlCache';
import { ProviderError } from '../errors';
import { fetchBlob } from '../http';
import type { TerrainProvider } from './TerrainProvider';

/** AWS Terrain Tiles (Tilezen/Mapzen "joerd"), Terrarium PNG encoding. No key. */
const DEFAULT_BASE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
/** The tiles were built once (2017) and are not updated: keep them a year. */
const YEAR_MS = 365 * 86_400_000;

/** Heights from Terrarium RGBA pixels: `(R × 256 + G + B / 256) − 32768` metres. */
export function decodeTerrarium(rgba: Uint8ClampedArray): Float32Array {
  const heights = new Float32Array(rgba.length / 4);
  for (let k = 0; k < heights.length; k += 1) {
    const at = k * 4;
    heights[k] = (rgba[at] ?? 0) * 256 + (rgba[at + 1] ?? 0) + (rgba[at + 2] ?? 0) / 256 - 32768;
  }
  return heights;
}

/**
 * A PNG's RGBA pixels, exactly as stored: no colour management or alpha premultiplication,
 * which would change the encoded heights.
 */
async function decodePng(blob: Blob): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('No 2D canvas to read the tile with');
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  } finally {
    bitmap.close();
  }
}

export function createTerrariumTerrain(
  options: {
    baseUrl?: string;
    fetchFn?: typeof fetch;
    decodeImage?: (blob: Blob) => Promise<Uint8ClampedArray>;
    cache?: TtlCache<Float32Array>;
  } = {},
): TerrainProvider {
  const {
    baseUrl = DEFAULT_BASE_URL,
    fetchFn = globalThis.fetch.bind(globalThis),
    decodeImage = decodePng,
    // 256 kB a tile: about 16 MB in memory at most; the rest stays in IndexedDB.
    cache = createTtlCache<Float32Array>({ name: 'terrain', ttlMs: YEAR_MS, maxMemory: 64 }),
  } = options;

  return {
    tile(key, signal) {
      return cached(cache, tileId(key), async () => {
        const url = new URL(`${baseUrl}/${tileId(key)}.png`);
        const blob = await fetchBlob(fetchFn, url, signal);
        let rgba: Uint8ClampedArray;
        try {
          rgba = await decodeImage(blob);
        } catch (error) {
          throw new ProviderError('invalid-response', `${url.host} sent an unreadable tile`, {
            cause: error,
          });
        }
        if (rgba.length !== TILE_SIZE * TILE_SIZE * 4) {
          throw new ProviderError('invalid-response', `${url.host} sent a tile of the wrong size`);
        }
        return decodeTerrarium(rgba);
      });
    },
  };
}
