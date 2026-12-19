import { createCloudPainter, type DrawRequest } from '../../core/weather/cloudTexture';

/** Draws the clouds off the main thread: the shapes of a new view take a good tenth of a second. */
// The worker's global scope, typed by hand: the app is compiled with the DOM library, not WebWorker.
const scope = self as unknown as {
  postMessage: (message: ImageBitmap, transfer: Transferable[]) => void;
  onmessage: ((event: MessageEvent<DrawRequest>) => void) | null;
};
const paint = createCloudPainter();

scope.onmessage = ({ data }) => {
  const { width, height } = data.region;
  // As a bitmap the main thread has nothing left to convert: it only hands it to the graphics card.
  createImageBitmap(new ImageData(paint(data), width, height)).then((bitmap) => {
    scope.postMessage(bitmap, [bitmap]);
    // A rejected promise alone would never reach the page.
  }, reportError);
};
