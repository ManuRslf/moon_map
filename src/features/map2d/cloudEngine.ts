import { HOUR_MS } from '../../core/weather/clouds';
import type { DrawRequest, Region } from '../../core/weather/cloudTexture';
import { latticeFor, type Lattice, type MapView } from '../../core/weather/lattice';
import { NO_COVER, type CloudSeries } from '../../core/weather/types';
import { ProviderError } from '../../providers/errors';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { MAX_AGE_MS, RETRY_AFTER_MS } from '../shared/forecastRefresh';

export type { DrawRequest };

/** A picture of the clouds, ready for the graphics card, and where in the world it lies. */
export interface CloudImage {
  bitmap: ImageBitmap;
  region: Region;
}

export type CloudState = { status: 'off' | 'failed' } | { status: 'ready'; image: CloudImage };

/** Where the drawing happens: a worker in the app. */
export interface CloudCompute {
  draw: (request: DrawRequest) => Promise<ImageBitmap>;
  dispose: () => void;
}

export interface CloudInput {
  on: boolean;
  view: MapView;
  /** The map's size in screen pixels. */
  width: number;
  height: number;
  time: Date;
}

/** The map must rest this long before the clouds follow it. */
const SETTLE_MS = 400;

/** The picture reaches this far past each side of the view, as a share of it. */
const MARGIN = 0.15;
/** Screen pixels to one of the picture's: clouds are soft. More on a screen too large for that. */
const PIXEL = 2;
const MAX_PIXELS = 700_000;

/** The same view with its middle on the first copy of the world, as image corners must be. */
function onFirstCopy(view: MapView): MapView {
  const copy = Math.floor((view.west + view.east) / 2);
  return { ...view, west: view.west - copy, east: view.east - copy };
}

/** The part of the world to draw for a view, and at which size. */
export function regionFor(seen: MapView, width: number, height: number): Region {
  const view = onFirstCopy(seen);
  const reach = 1 + 2 * MARGIN;
  const pixel = Math.max(PIXEL, Math.sqrt((width * height * reach ** 2) / MAX_PIXELS));
  const step = ((view.east - view.west) / width) * pixel;
  const count = (span: number) => Math.max(1, Math.floor(span / step + 1e-6));
  // One world at most, and nothing beyond its top and bottom.
  const wide = Math.min(1, (view.east - view.west) * reach);
  const margin = (view.south - view.north) * MARGIN;
  const top = Math.max(0, view.north - margin);
  const columns = count(wide);
  // Its middle a pixel inside the world's first copy at least: MapLibre refuses it on the edge.
  const middle = Math.min(1 - step, Math.max(step, (view.west + view.east) / 2));
  return {
    x: middle - (columns * step) / 2,
    y: top,
    step,
    width: columns,
    height: count(Math.min(1, view.south + margin) - top),
  };
}

interface Loaded {
  key: string;
  region: Region;
  zoom: number;
  lattice: Lattice;
  series: Map<string, CloudSeries>;
  at: number;
}

/** The hour nearest to `time` and the cover at each point then; null without any forecast. */
function coverAt(
  { lattice, series }: Loaded,
  time: Date,
): { hour: number; cover: Float32Array } | null {
  const hour = Math.round(time.getTime() / HOUR_MS);
  const cover = Float32Array.from(lattice.points, ({ id }) => {
    const point = series.get(id);
    const value = point?.cover[hour - Math.round(point.startMs / HOUR_MS)] ?? NO_COVER;
    return value === NO_COVER ? Number.NaN : value;
  });
  return cover.every((value) => Number.isNaN(value)) ? null : { hour, cover };
}

/**
 * Keeps the map's clouds in step with the view and the time. A new view is asked for once the map
 * has rested; another hour only repaints. The clouds on the map stay until better ones are ready:
 * while loading, after a failure, and while a used-up quota forbids asking.
 */
export function createCloudEngine(deps: {
  weather: Pick<WeatherProvider, 'cloudGrid'>;
  compute: CloudCompute;
  onState: (state: CloudState) => void;
}) {
  let input: CloudInput | undefined;
  /** The view last asked for, or about to be. */
  let wantedKey = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: AbortController | undefined;
  /** The view changed during the request: load again after it. */
  let loadNext = false;
  let holdUntil = 0;
  let quotaUntil = 0;
  let loaded: Loaded | undefined;
  let drawing = false;
  /** No drawing before this: the last one failed. */
  let drawHoldUntil = 0;
  let painted: { key: string; image: CloudImage } | undefined;
  let shown: CloudImage | 'off' | 'failed' | undefined;

  function report(next: CloudImage | 'off' | 'failed') {
    if (shown === next) return;
    shown = next;
    deps.onState(typeof next === 'string' ? { status: next } : { status: 'ready', image: next });
  }

  function stopLoading() {
    clearTimeout(timer);
    timer = undefined;
    running?.abort();
    running = undefined;
    loadNext = false;
  }

  function finishRequest(): boolean {
    running = undefined;
    const again = loadNext;
    loadNext = false;
    return again;
  }

  function loadIn(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(load, ms);
  }

  function failed() {
    if (!shown || shown === 'off') report('failed');
  }

  function load() {
    timer = undefined;
    if (!input) return;
    // Every point asked for counts against the quota, even in a cancelled request: let the one
    // before finish (the provider keeps its points), then ask for what is still missing.
    if (running) {
      loadNext = true;
      return;
    }
    const wait = quotaUntil - Date.now();
    if (wait > 0) {
      loadIn(wait);
      return;
    }
    const { width, height } = input;
    const view = onFirstCopy(input.view);
    const lattice = latticeFor(view);
    // A map wider than the world shows a point twice: ask for it once.
    const points = [...new Map(lattice.points.map((point) => [point.id, point])).values()];
    const key = wantedKey;
    const own = new AbortController();
    running = own;
    deps.weather.cloudGrid(points, own.signal).then(
      (series) => {
        if (own.signal.aborted) return;
        const again = finishRequest();
        loaded = {
          key,
          region: regionFor(view, width, height),
          zoom: view.zoom,
          lattice,
          series,
          at: Date.now(),
        };
        paint();
        if (again) load();
      },
      (error: unknown) => {
        if (own.signal.aborted) return;
        const again = finishRequest();
        holdUntil = Date.now() + RETRY_AFTER_MS;
        if (error instanceof ProviderError && error.retryAt) {
          quotaUntil = Math.max(holdUntil, error.retryAt.getTime());
          loadIn(quotaUntil - Date.now());
        } else if (again) {
          loadIn(RETRY_AFTER_MS);
        }
        failed();
      },
    );
  }

  function paint() {
    if (!input?.on || !loaded) return;
    const now = coverAt(loaded, input.time);
    if (!now) {
      report('off');
      return;
    }
    const key = `${loaded.key}|${loaded.at}|${now.hour}`;
    if (painted?.key === key) {
      report(painted.image);
      return;
    }
    // One at a time: the latest hour is painted once this one is done.
    if (drawing || Date.now() < drawHoldUntil) return;
    drawing = true;
    const { region, zoom, lattice } = loaded;
    const { x, y, step, columns, rows } = lattice;
    deps.compute.draw({ region, zoom, grid: { x, y, step, columns, rows, cover: now.cover } }).then(
      (bitmap) => {
        drawing = false;
        painted = { key, image: { bitmap, region } };
        // An hour the user has scrubbed past is still shown, unless there is nothing to show now.
        if (input?.on && loaded && coverAt(loaded, input.time)) report(painted.image);
        paint();
      },
      () => {
        drawing = false;
        drawHoldUntil = Date.now() + RETRY_AFTER_MS;
        failed();
      },
    );
  }

  return {
    update(next: CloudInput): void {
      input = next;
      if (!next.on) {
        stopLoading();
        wantedKey = loaded?.key ?? '';
        report('off');
        return;
      }
      const key = JSON.stringify([next.view, next.width, next.height]);
      if (key !== wantedKey) {
        wantedKey = key;
        loadIn(SETTLE_MS);
      } else if (!timer && !running && Date.now() >= holdUntil) {
        const fresh = loaded?.key === key && Date.now() - loaded.at < MAX_AGE_MS;
        if (!fresh) load();
      }
      paint();
    },
    /** Another time for the clouds it has, asking for nothing. */
    retime(time: Date): void {
      if (input) input = { ...input, time };
      paint();
    },
    dispose(): void {
      stopLoading();
      input = undefined;
      deps.compute.dispose();
    },
  };
}
