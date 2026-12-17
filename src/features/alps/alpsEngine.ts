import { mayReach, type SummitCell } from '../../core/alps/reach';
import { tileId, type TileKey } from '../../core/alps/terrain';
import type { DaySummit } from '../../core/alps/types';
import type { TerrainProvider } from '../../providers/terrain/TerrainProvider';
import type { AlpsRequest, AlpsResult, FetchTiles } from './alignmentRun';

/** What the map shows of the Alps alignments. */
export type AlpsState =
  | { status: 'off' | 'out-of-range' | 'computing' | 'failed' }
  | { status: 'ready'; summits: DaySummit[] };

/** Where the runs happen: the worker in the app, the runner itself in tests. */
export interface AlpsCompute {
  run: (request: AlpsRequest, fetchTiles: FetchTiles) => Promise<AlpsResult>;
  dispose: () => void;
}

export type AlpsInput = AlpsRequest & { on: boolean };

/** Tiles fetched at once: the browser's usual connections per host. */
const TILE_CONCURRENCY = 6;

async function fetchAll(
  terrain: TerrainProvider,
  keys: readonly TileKey[],
  signal: AbortSignal,
): Promise<Map<string, Float32Array>> {
  const tiles = new Map<string, Float32Array>();
  let next = 0;
  const lane = async () => {
    for (let key = keys[next++]; key; key = keys[next++]) {
      tiles.set(tileId(key), await terrain.tile(key, signal));
    }
  };
  await Promise.all(Array.from({ length: Math.min(TILE_CONCURRENCY, keys.length) }, lane));
  return tiles;
}

/** After a failure, the same input is tried again on an update this long after it, no sooner. */
const RETRY_AFTER_MS = 10_000;

const inputKey = (input: AlpsInput) =>
  JSON.stringify([
    input.on,
    input.observer,
    input.refraction,
    input.day.start.getTime(),
    input.day.end.getTime(),
    input.aroundDeg,
  ]);

/**
 * Keeps the Alps state in step with the inputs: off, out of range (decided from `cells`, without
 * loading the summits or starting the worker), or a run. A newer input aborts the run in flight,
 * whose result is then dropped; a run that fails reports `failed`, never part of an answer, and
 * is tried again (on a fresh worker) by an update at least `RETRY_AFTER_MS` later.
 */
export function createAlpsEngine(deps: {
  terrain: TerrainProvider;
  cells: readonly SummitCell[];
  /** Made on the first run, so nothing loads while the switch is off or the place is far. */
  compute: () => AlpsCompute;
  onState: (state: AlpsState) => void;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  let compute: AlpsCompute | undefined;
  let running: AbortController | undefined;
  let lastKey: string | undefined;
  let failedAt: number | undefined;

  return {
    update(input: AlpsInput): void {
      const key = inputKey(input);
      const retry = failedAt !== undefined && now() - failedAt >= RETRY_AFTER_MS;
      if (key === lastKey && !retry) return;
      lastKey = key;
      failedAt = undefined;
      running?.abort();
      running = undefined;
      if (!input.on) {
        deps.onState({ status: 'off' });
        return;
      }
      const { on: _on, ...request } = input;
      if (!mayReach(request.observer, request.refraction, deps.cells)) {
        deps.onState({ status: 'out-of-range' });
        return;
      }
      const own = new AbortController();
      running = own;
      deps.onState({ status: 'computing' });
      compute ??= deps.compute();
      compute
        .run(request, (keys) => fetchAll(deps.terrain, keys, own.signal))
        .then(
          (result) => {
            if (!own.signal.aborted) deps.onState(result);
          },
          () => {
            if (own.signal.aborted) return;
            // The worker may have stopped: the next try starts a fresh one.
            compute?.dispose();
            compute = undefined;
            failedAt = now();
            deps.onState({ status: 'failed' });
          },
        );
    },
    dispose(): void {
      running?.abort();
      running = undefined;
      lastKey = undefined;
      compute?.dispose();
      compute = undefined;
    },
  };
}
