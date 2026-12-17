import type { SummitCell } from '../../core/alps/reach';
import rows from './alpsCells.json';

/**
 * The highest shipped summit per 1° cell (written with the summits by `pnpm data:alps-peaks`):
 * half a kilobyte in the main bundle that tells a place out of range without loading the summits.
 */
export const ALPS_CELLS: readonly SummitCell[] = rows.map(
  ([south = 0, west = 0, maxHeightM = 0]) => ({
    south,
    west,
    maxHeightM,
  }),
);
