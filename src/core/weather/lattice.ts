import { fromMercator } from '../geo/mercator';
import type { LatticePoint } from './types';

/** A point is one forecast request each: a view never asks for more. */
export const MAX_POINTS = 80;
/** Finer than this the points would be closer together than the model's own 25 km cells. */
const MAX_Z = 10;

/** What the map shows, in Web Mercator (0–1; west of 0 or east of 1 on a neighbouring copy). */
export interface MapView {
  west: number;
  east: number;
  north: number;
  south: number;
  zoom: number;
}

/** Points in rows from the north-west, `step` apart (Mercator), the first at (x, y). */
export interface Lattice {
  points: LatticePoint[];
  columns: number;
  rows: number;
  x: number;
  y: number;
  step: number;
}

/**
 * The forecast points for a view: map tile corners, so they don't move with the map. They cover
 * the view and one more ring (to blend towards the edges), coarser when that takes too many.
 */
export function latticeFor(view: MapView): Lattice {
  for (let z = Math.min(MAX_Z, Math.max(0, Math.round(view.zoom) + 1)); ; z--) {
    const tiles = 2 ** z;
    const firstColumn = Math.floor(view.west * tiles) - 1;
    const lastColumn = Math.ceil(view.east * tiles) + 1;
    const firstRow = Math.max(0, Math.floor(view.north * tiles) - 1);
    const lastRow = Math.min(tiles, Math.ceil(view.south * tiles) + 1);
    const columns = lastColumn - firstColumn + 1;
    const rows = lastRow - firstRow + 1;
    if (columns * rows > MAX_POINTS && z > 0) continue;

    const step = 1 / tiles;
    // The same corner has the same id at every z, and on every copy of the world.
    const scale = 2 ** (MAX_Z - z);
    const points = Array.from({ length: columns * rows }, (_, k) => {
      const column = firstColumn + (k % columns);
      const row = firstRow + Math.floor(k / columns);
      const wrapped = ((column % tiles) + tiles) % tiles;
      return {
        id: `${wrapped * scale}/${row * scale}`,
        ...fromMercator({ x: wrapped * step, y: row * step }),
      };
    });
    return { points, columns, rows, x: firstColumn * step, y: firstRow * step, step };
  }
}
