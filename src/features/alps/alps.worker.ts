import '../../providers/strictZod';
import { createAlignmentRunner } from './alignmentRun';
import { loadAlpsPeaks } from './peaks';
import type { FromWorker, ToWorker } from './workerProtocol';

/**
 * The Alps worker: places the summits, finds the day's candidates and walks their sight lines
 * off the main thread. It holds the summits and the last place's tiles; the page fetches tiles.
 */
// The worker's global scope, typed by hand: the app is compiled with the DOM library, not WebWorker.
const scope = self as unknown as {
  postMessage: (message: FromWorker) => void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
};
const runner = createAlignmentRunner({ loadPeaks: loadAlpsPeaks });
/** The current run's request for tiles, if it is waiting for some. */
let waiting:
  | {
      id: number;
      resolve: (tiles: Map<string, Float32Array>) => void;
      reject: (error: Error) => void;
    }
  | undefined;

/** The current run: a newer one aborts it. */
let current: AbortController | undefined;

const post = (message: FromWorker) => {
  scope.postMessage(message);
};

scope.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.kind === 'run') {
    // A newer run: the older one stops, and its tiles will never come.
    current?.abort();
    waiting?.reject(new Error('Superseded'));
    waiting = undefined;
    const own = new AbortController();
    current = own;
    const { id } = data;
    runner
      .run(
        data.request,
        (keys) =>
          own.signal.aborted
            ? Promise.reject(new Error('Superseded'))
            : new Promise((resolve, reject) => {
                waiting = { id, resolve, reject };
                post({ kind: 'need', id, keys });
              }),
        own.signal,
      )
      .then(
        (result) => {
          post({ kind: 'done', id, result });
        },
        (error: unknown) => {
          post({ kind: 'failed', id, message: String(error) });
        },
      );
    return;
  }
  const run = waiting;
  if (run?.id !== data.id) return;
  waiting = undefined;
  if (data.kind === 'tiles') run.resolve(new Map(data.tiles));
  else run.reject(new Error('A terrain tile failed to load'));
};
