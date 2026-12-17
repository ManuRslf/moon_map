import { createSightRun, dayCandidates, placeSummits } from '../../core/alps/classify';
import type { Visibility } from '../../core/alps/sight';
import {
  heightsFromTiles,
  tileId,
  tilesFor,
  zoomForDistance,
  type TileKey,
} from '../../core/alps/terrain';
import type { DaySummit, PlacedSummit, Summit } from '../../core/alps/types';
import { moonTrack } from '../../core/astro/track';
import type { Observer } from '../../core/types';

/** One question: which summits does the Moon pass around during `day`, seen from `observer`? */
export interface AlpsRequest {
  observer: Observer;
  refraction: boolean;
  day: { start: Date; end: Date };
  /** The closeness setting, in degrees (CLOSENESS_DEG). */
  aroundDeg: number;
}

export type AlpsResult = { status: 'out-of-range' } | { status: 'ready'; summits: DaySummit[] };

/** Fetches terrain tiles, all of them or none: it rejects (failed or aborted) rather than skip one. */
export type FetchTiles = (keys: TileKey[]) => Promise<ReadonlyMap<string, Float32Array>>;

/** What is known of one place: its summits in range, their sight lines so far, and their tiles. */
interface Place {
  key: string;
  /** The observer, standing on the terrain data where the given elevation is below it. */
  standing: Observer;
  placed: PlacedSummit[];
  seen: Map<number, Visibility>;
  tiles: Map<string, Float32Array>;
}

const placeKey = ({ observer: o, refraction }: AlpsRequest) =>
  `${String(o.latitude)},${String(o.longitude)},${String(o.elevationM)},${String(refraction)}`;

/** Fetches `keys` into `tiles`: a tile that doesn't come is an error. */
async function fetchInto(
  keys: TileKey[],
  tiles: Map<string, Float32Array>,
  fetchTiles: FetchTiles,
): Promise<void> {
  const fetched = await fetchTiles(keys);
  for (const key of keys) {
    const id = tileId(key);
    const tile = fetched.get(id);
    if (!tile) throw new Error(`Terrain tile ${id} did not come`);
    tiles.set(id, tile);
  }
}

/** The terrain data's ground height under the observer, its tiles fetched into `tiles`. */
async function groundUnder(
  observer: Observer,
  tiles: Map<string, Float32Array>,
  fetchTiles: FetchTiles,
): Promise<number> {
  const z = zoomForDistance(0);
  await fetchInto(tilesFor([{ point: observer, distanceM: 0, z }]), tiles, fetchTiles);
  return heightsFromTiles(tiles)(observer, z);
}

/**
 * Answers requests one place at a time, remembering the last place: a new day or closeness for it
 * only walks the sight lines of summits not looked at yet, over the tiles already fetched.
 * Runs in the worker; `fetchTiles` reaches back to the page for the tiles.
 */
export function createAlignmentRunner(deps: { loadPeaks: () => Promise<readonly Summit[]> }) {
  let place: Place | undefined;

  return {
    /** `signal`: a newer request superseded this one; it stops at its next wait. */
    async run(
      request: AlpsRequest,
      fetchTiles: FetchTiles,
      signal?: AbortSignal,
    ): Promise<AlpsResult> {
      const { observer, refraction, day, aroundDeg } = request;
      const key = placeKey(request);
      if (place?.key !== key) {
        // The eye stands on the terrain data where the place's elevation is lower (a fresh map tap
        // says 0 m until its lookup answers): the summits are placed from where their sight lines
        // start. The ground comes while the summits load.
        const tiles = new Map<string, Float32Array>();
        const [peaks, groundM] = await Promise.all([
          deps.loadPeaks(),
          groundUnder(observer, tiles, fetchTiles),
        ]);
        signal?.throwIfAborted();
        const standing = { ...observer, elevationM: Math.max(observer.elevationM, groundM) };
        const placed = placeSummits(standing, refraction, peaks);
        place = { key, standing, placed, seen: new Map(), tiles };
      }
      // A newer request may replace `place` while this one waits for tiles: keep this one's own.
      const here = place;
      if (here.placed.length === 0) return { status: 'out-of-range' };

      const track = moonTrack(here.standing, day.start, day.end, 1, { refraction });
      const candidates = dayCandidates({ track, aroundDeg, summits: here.placed });
      const targets = candidates.filter((c) => !here.seen.has(c.summit.id)).map((c) => c.summit);
      if (targets.length > 0) {
        const sight = createSightRun({ observer: here.standing, refraction, targets });
        for (;;) {
          const step = sight.advance(here.tiles);
          if ('visibility' in step) {
            for (const [id, visibility] of step.visibility) here.seen.set(id, visibility);
            break;
          }
          await fetchInto(step.need, here.tiles, fetchTiles);
          signal?.throwIfAborted();
        }
      }

      const summits = candidates.flatMap(({ summit, approach, weight }): DaySummit[] => {
        const visibility = here.seen.get(summit.id);
        return visibility === 'visible' || visibility === 'borderline'
          ? [{ ...summit, visibility, approach, weight }]
          : [];
      });
      return { status: 'ready', summits };
    },
  };
}
