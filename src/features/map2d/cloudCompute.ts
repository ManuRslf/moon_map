import type { CloudCompute } from './cloudEngine';

/** Draws in a worker, started with the first picture. One picture at a time (the engine's rule). */
export function createCloudCompute(): CloudCompute {
  let worker: Worker | undefined;
  return {
    draw: (request) =>
      new Promise((resolve, reject) => {
        worker ??= new Worker(new URL('./clouds.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
          resolve(data);
        };
        worker.onerror = (event) => {
          // A new worker next time: this one may never have started.
          event.preventDefault();
          worker?.terminate();
          worker = undefined;
          reject(new Error(event.message));
        };
        worker.postMessage(request);
      }),
    dispose: () => {
      worker?.terminate();
      worker = undefined;
    },
  };
}
