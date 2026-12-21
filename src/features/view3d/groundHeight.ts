import type { TerrainProvider } from '@cesium/engine';
import type { Observer } from '../../core/types';
import type { Cesium } from './scene';

/**
 * The height of Cesium's ground at a place, in metres above the ellipsoid. Rejects when it can't be
 * known: the elevation above sea level is no substitute, tens of metres off from that height, and
 * the view would stand underground or float.
 */
export async function groundHeightM(
  cesium: Cesium,
  terrain: TerrainProvider,
  observer: Observer,
): Promise<number> {
  // Cesium leaves the height as it was where a tile has none: NaN tells that from a real one.
  const spot = cesium.core.Cartographic.fromDegrees(
    observer.longitude,
    observer.latitude,
    Number.NaN,
  );
  await cesium.engine.sampleTerrainMostDetailed(terrain, [spot], true);
  if (!Number.isFinite(spot.height)) throw new Error('No ground height from Cesium.');
  return spot.height;
}
