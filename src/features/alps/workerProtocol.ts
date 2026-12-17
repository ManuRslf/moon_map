import type { TileKey } from '../../core/alps/terrain';
import type { AlpsRequest, AlpsResult, FetchTiles } from './alignmentRun';
import type { AlpsCompute } from './alpsEngine';

/** Page → worker. A `run` supersedes every earlier one. */
export type ToWorker =
  | { kind: 'run'; id: number; request: AlpsRequest }
  | { kind: 'tiles'; id: number; tiles: [string, Float32Array][] }
  | { kind: 'tiles-failed'; id: number };

/** Worker → page. */
export type FromWorker =
  | { kind: 'need'; id: number; keys: TileKey[] }
  | { kind: 'done'; id: number; result: AlpsResult }
  | { kind: 'failed'; id: number; message: string };

interface Pending {
  id: number;
  fetchTiles: FetchTiles;
  resolve: (result: AlpsResult) => void;
  reject: (error: Error) => void;
}

/**
 * The page's side of the worker: runs go to the worker, which asks back for the tiles it needs
 * (fetched here, where the terrain provider and its cache live). Tiles are copied, not
 * transferred: the provider's cache keeps its own.
 */
export function createWorkerCompute(worker: Worker): AlpsCompute {
  let lastId = 0;
  let stopped = false;
  // One run at a time: a new one supersedes it.
  let current: Pending | undefined;
  const drop = (message: string) => {
    current?.reject(new Error(message));
    current = undefined;
  };
  const post = (message: ToWorker) => {
    worker.postMessage(message);
  };

  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    const run = current;
    if (run?.id !== data.id) return;
    if (data.kind === 'need') {
      run.fetchTiles(data.keys).then(
        (tiles) => {
          post({ kind: 'tiles', id: data.id, tiles: [...tiles] });
        },
        () => {
          post({ kind: 'tiles-failed', id: data.id });
        },
      );
      return;
    }
    current = undefined;
    if (data.kind === 'done') run.resolve(data.result);
    else run.reject(new Error(data.message));
  };
  // The worker's script failed to load or threw outside a run.
  worker.onerror = () => {
    stopped = true;
    drop('The Alps worker stopped');
  };

  return {
    run(request, fetchTiles) {
      drop('Superseded');
      if (stopped) return Promise.reject(new Error('The Alps worker stopped'));
      lastId += 1;
      const id = lastId;
      return new Promise((resolve, reject) => {
        current = { id, fetchTiles, resolve, reject };
        post({ kind: 'run', id, request });
      });
    },
    dispose() {
      drop('Disposed');
      worker.terminate();
    },
  };
}
