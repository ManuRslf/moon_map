import type { TileKey } from '../../core/alps/terrain';

export interface TerrainProvider {
  /**
   * Ground heights for one map tile: `TILE_SIZE × TILE_SIZE` metres above sea level, row-major
   * from the top-left. Throws ProviderError on failure (never a partial tile).
   */
  tile: (key: TileKey, signal?: AbortSignal) => Promise<Float32Array>;
}
