import type { HeightmapTerrainData, TerrainProvider } from '@cesium/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { groundHeightM } from './groundHeight';
import type { Cesium } from './scene';

const CHAMONIX = { latitude: 45.9237, longitude: 6.8694, elevationM: 1035 };

let cesium: Cesium;
beforeAll(async () => {
  const [core, engine] = await Promise.all([import('@cesium/core'), import('@cesium/engine')]);
  cesium = { core, engine };
}, 30_000);

/** Terrain with data down to level 5, whose tiles answer as given: Cesium's own sampling reads it. */
function terrain(tile: () => Promise<HeightmapTerrainData>): TerrainProvider {
  return {
    tilingScheme: new cesium.engine.GeographicTilingScheme(),
    availability: { computeMaximumLevelAtPosition: () => 5 },
    requestTileGeometry: tile,
  } as unknown as TerrainProvider;
}

describe('groundHeightM', () => {
  it("reads Cesium's own ground height", async () => {
    const flat = new cesium.engine.HeightmapTerrainData({
      buffer: new Float32Array(4).fill(1083),
      width: 2,
      height: 2,
    });
    const height = await groundHeightM(
      cesium,
      terrain(() => Promise.resolve(flat)),
      CHAMONIX,
    );
    expect(height).toBeCloseTo(1083, 6);
  });

  it('rejects when the tile cannot be fetched, instead of guessing', async () => {
    const lost = terrain(() => Promise.reject(new Error('offline')));
    await expect(groundHeightM(cesium, lost, CHAMONIX)).rejects.toThrow('offline');
  });

  it('rejects when the tile has no height there', async () => {
    const empty = {
      interpolateHeight: () => undefined,
      createMesh: () => Promise.resolve(),
    } as unknown as HeightmapTerrainData;
    await expect(
      groundHeightM(
        cesium,
        terrain(() => Promise.resolve(empty)),
        CHAMONIX,
      ),
    ).rejects.toThrow('No ground height');
  });
});
