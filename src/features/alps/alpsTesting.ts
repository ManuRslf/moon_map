import { apparentElevationDeg, EYE_HEIGHT_M } from '../../core/alps/sight';
import { TILE_SIZE, type TileKey } from '../../core/alps/terrain';
import type { Summit } from '../../core/alps/types';
import { moonPosition } from '../../core/astro/moon';
import { geodesicDestination } from '../../core/geo/geodesic';
import type { Observer } from '../../core/types';
import { ProviderError } from '../../providers/errors';
import type { TerrainProvider } from '../../providers/terrain/TerrainProvider';

/** Test helpers for the Alps feature (not shipped: only tests import this). */

/**
 * A summit `distanceKm` from `observer` right where the Moon stands, 2–3° high, during `day`:
 * over flat ground at the observer's elevation it lines up with the Moon and is in plain view.
 */
export function summitUnderTheMoon(
  observer: Observer,
  day: { start: Date; end: Date },
  distanceKm = 25,
): Summit {
  for (let ms = day.start.getTime(); ms < day.end.getTime(); ms += 60_000) {
    const { azimuthDeg, altitudeDeg } = moonPosition(observer, new Date(ms), { refraction: true });
    if (altitudeDeg < 2 || altitudeDeg > 3) continue;
    const eye = observer.elevationM + EYE_HEIGHT_M;
    let low = 0;
    let high = 9000;
    for (let k = 0; k < 50; k += 1) {
      const mid = (low + high) / 2;
      const deg = apparentElevationDeg(distanceKm * 1000, mid, eye, true);
      if (deg < altitudeDeg) low = mid;
      else high = mid;
    }
    const point = geodesicDestination(observer, azimuthDeg, distanceKm);
    return { id: 0, name: 'Pointe du Test', ...point, heightM: low };
  }
  throw new Error('The Moon never stands 2–3° high that day');
}

/**
 * A terrain provider of flat ground at `groundM` that records every tile asked for, can hold
 * every answer until released, and can fail the tiles `fail` picks.
 */
export function flatTerrain(groundM: number, fail: (key: TileKey) => boolean = () => false) {
  const calls: TileKey[] = [];
  let gate: Promise<void> | undefined;
  let open: (() => void) | undefined;
  const terrain: TerrainProvider = {
    async tile(key, signal) {
      calls.push(key);
      if (gate) await gate;
      if (signal?.aborted) throw new ProviderError('aborted', 'Aborted');
      if (fail(key)) throw new ProviderError('http', 'Tile failed');
      return new Float32Array(TILE_SIZE * TILE_SIZE).fill(groundM);
    },
  };
  return {
    terrain,
    calls,
    hold() {
      gate = new Promise((resolve) => {
        open = resolve;
      });
    },
    release() {
      gate = undefined;
      open?.();
    },
  };
}
