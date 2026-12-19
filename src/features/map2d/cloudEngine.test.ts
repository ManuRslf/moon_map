import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapView } from '../../core/weather/lattice';
import { NO_COVER, type CloudSeries, type LatticePoint } from '../../core/weather/types';
import { ProviderError } from '../../providers/errors';
import { createCloudEngine, regionFor, type CloudState, type DrawRequest } from './cloudEngine';

const HOUR = 3_600_000;
const START = Date.parse('2026-12-20T00:00:00Z');
const at = (hours: number) => new Date(START + hours * HOUR);

const VIEW: MapView = { west: 0.5, east: 0.52, north: 0.35, south: 0.365, zoom: 7 };
const EAST: MapView = { ...VIEW, west: 0.6, east: 0.62 };

/** 24 hours; hour `k` has `k` percent cloud everywhere; the last two have no forecast. */
const series: CloudSeries = {
  startMs: START,
  cover: Uint8Array.from({ length: 24 }, (_, k) => (k < 22 ? k : NO_COVER)),
};

interface Request {
  points: readonly LatticePoint[];
  signal: AbortSignal | undefined;
  answer: () => void;
  fail: (error: unknown) => void;
}

function setup() {
  const requests: Request[] = [];
  const drawn: { request: DrawRequest; done: () => void; fail: () => void }[] = [];
  const states: CloudState[] = [];
  let disposed = false;
  const engine = createCloudEngine({
    weather: {
      cloudGrid: (points, signal) =>
        new Promise((resolve, reject) => {
          requests.push({
            points,
            signal,
            answer: () => {
              resolve(new Map(points.map(({ id }) => [id, series])));
            },
            fail: reject,
          });
        }),
    },
    compute: {
      draw: (request) =>
        new Promise((resolve, reject) => {
          drawn.push({
            request,
            fail: () => {
              reject(new Error('no worker'));
            },
            done: () => {
              // The engine never looks inside.
              resolve({} as ImageBitmap);
            },
          });
        }),
      dispose: () => {
        disposed = true;
      },
    },
    onState: (state) => states.push(state),
  });
  const update = (view: MapView, time: Date, on = true) => {
    engine.update({ on, view, width: 800, height: 600, time });
  };
  return { engine, update, requests, drawn, states, isDisposed: () => disposed };
}

/** Lets promises settle without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** The clouds of VIEW at hour 5, on the map. */
async function shown() {
  const all = setup();
  all.update(VIEW, at(5));
  await vi.advanceTimersByTimeAsync(400);
  all.requests[0]?.answer();
  await settle();
  all.drawn[0]?.done();
  await settle();
  return all;
}

/** Then moved to another view, whose request is running. */
async function shownThen(view: MapView) {
  const all = await shown();
  all.update(view, at(5));
  await vi.advanceTimersByTimeAsync(400);
  return all;
}

beforeEach(() => {
  vi.useFakeTimers({ now: START });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createCloudEngine', () => {
  it('asks once, 400 ms after the last move, then shows the hour’s clouds', async () => {
    const { update, requests, drawn, states } = setup();
    update(EAST, at(5));
    await vi.advanceTimersByTimeAsync(300);
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(399);
    expect(requests).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(1);
    const ids = requests[0]?.points.map(({ id }) => id) ?? [];
    expect(new Set(ids).size).toBe(ids.length);

    requests[0]?.answer();
    await settle();
    expect(drawn).toHaveLength(1);
    expect(new Set(drawn[0]?.request.grid.cover)).toEqual(new Set([5]));
    drawn[0]?.done();
    await settle();
    expect(states.at(-1)).toMatchObject({ status: 'ready', image: { region: { height: 390 } } });
  });

  it('a new hour asks for nothing and repaints; the same hour does neither', async () => {
    const { update, requests, drawn } = await shown();
    update(VIEW, new Date(at(5).getTime() + 10 * 60_000));
    await settle();
    expect(drawn).toHaveLength(1);
    update(VIEW, at(6));
    await vi.advanceTimersByTimeAsync(1000);
    expect(drawn).toHaveLength(2);
    expect(drawn[1]?.request.grid.cover[0]).toBe(6);
    expect(requests).toHaveLength(1);
  });

  it('while one is being drawn, only the latest hour waits', async () => {
    const { update, drawn } = await shown();
    for (const hour of [6, 7, 8, 9]) update(VIEW, at(hour));
    await settle();
    expect(drawn).toHaveLength(2);
    drawn[1]?.done();
    await settle();
    expect(drawn).toHaveLength(3);
    expect(drawn[2]?.request.grid.cover[0]).toBe(9);
  });

  it('goes away when switched off or out of the forecast, and comes back without asking', async () => {
    const { update, requests, drawn, states } = await shown();
    update(VIEW, at(5), false);
    expect(states.at(-1)).toEqual({ status: 'off' });
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(1000);
    drawn.at(-1)?.done();
    await settle();
    expect(states.at(-1)?.status).toBe('ready');

    update(VIEW, at(23));
    expect(states.at(-1)).toEqual({ status: 'off' });
    update(VIEW, at(400));
    expect(states.at(-1)).toEqual({ status: 'off' });
    expect(requests).toHaveLength(1);
  });

  it('a drawing finished after the clouds were switched off is not shown', async () => {
    const { update, drawn, states } = await shown();
    update(VIEW, at(6));
    await settle();
    update(VIEW, at(6), false);
    drawn.at(-1)?.done();
    await settle();
    expect(states.at(-1)).toEqual({ status: 'off' });
  });

  it('asks for nothing while off', async () => {
    const { update, requests } = setup();
    update(VIEW, at(5), false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(requests).toHaveLength(0);
  });

  it('a newer view waits for the older request: its points are paid for, and may be shared', async () => {
    const { update, requests, drawn } = setup();
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(400);
    update(EAST, at(5));
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.signal?.aborted).toBe(false);
    requests[0]?.answer();
    await settle();
    expect(requests).toHaveLength(2);
    drawn[0]?.done();
    requests[1]?.answer();
    await settle();
    expect(drawn.at(-1)?.request.grid.x).toBeGreaterThan(0.55);
  });

  it('switching off drops the request', async () => {
    const { update, requests, drawn } = setup();
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(400);
    update(VIEW, at(5), false);
    expect(requests[0]?.signal?.aborted).toBe(true);
    requests[0]?.answer();
    await settle();
    expect(drawn).toHaveLength(0);
  });

  it('a used-up quota: keeps the clouds it has, and asks again only when allowed', async () => {
    const { update, requests, states } = await shown();
    const before = states.length;
    update(EAST, at(5));
    await vi.advanceTimersByTimeAsync(400);
    const retryAt = new Date(Date.now() + 30_000);
    requests[1]?.fail(new ProviderError('rate-limited', 'too many', { retryAt }));
    await settle();
    update(EAST, at(5));
    update({ ...EAST, east: 0.63 }, at(5));
    await vi.advanceTimersByTimeAsync(29_000);
    expect(requests).toHaveLength(2);
    expect(states).toHaveLength(before);
    await vi.advanceTimersByTimeAsync(1500);
    expect(requests).toHaveLength(3);
  });

  it('never hurries back after a used-up quota, even if its reset time has passed here', async () => {
    const { requests } = await shownThen(EAST);
    requests[1]?.fail(new ProviderError('rate-limited', 'quota', { retryAt: at(-1) }));
    await vi.advanceTimersByTimeAsync(9_000);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(requests).toHaveLength(3);
  });

  it('follows the time without asking for anything while the place’s forecast loads', async () => {
    const { engine, requests, drawn } = await shown();
    engine.retime(at(6));
    await settle();
    expect(drawn[1]?.request.grid.cover[0]).toBe(6);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(requests).toHaveLength(1);
  });

  it('a failed drawing is tried again, but not at once', async () => {
    const { update, drawn } = await shown();
    update(VIEW, at(6));
    drawn[1]?.fail();
    await settle();
    update(VIEW, at(7));
    update(VIEW, at(8));
    expect(drawn).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(10_000);
    update(VIEW, at(8));
    expect(drawn).toHaveLength(3);
  });

  it('a failure with nothing on the map is reported, and tried again later', async () => {
    const { update, requests, states } = setup();
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(400);
    requests[0]?.fail(new ProviderError('network', 'offline'));
    await settle();
    expect(states.at(-1)).toEqual({ status: 'failed' });
    update(VIEW, at(5));
    await vi.advanceTimersByTimeAsync(5000);
    expect(requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(5000);
    update(VIEW, at(5));
    await settle();
    expect(requests).toHaveLength(2);
  });

  it('asks again for the same view once its forecast is old', async () => {
    const { update, requests } = await shown();
    await vi.advanceTimersByTimeAsync(3.1 * HOUR);
    update(VIEW, at(5));
    await settle();
    expect(requests).toHaveLength(2);
  });

  it('stops everything when disposed', async () => {
    const { engine, update, requests, isDisposed } = setup();
    update(VIEW, at(5));
    engine.dispose();
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests).toHaveLength(0);
    expect(isDisposed()).toBe(true);
  });
});

describe('regionFor', () => {
  it('is the view and a margin, at half the screen’s pixels', () => {
    const region = regionFor(VIEW, 800, 600);
    expect(region.x).toBeCloseTo(0.5 - 0.15 * 0.02, 9);
    expect(region.width).toBe(520);
    expect(region.height).toBe(390);
    expect(region.step * region.width).toBeCloseTo(1.3 * 0.02, 5);
  });

  it('never grows past what is quick to draw', () => {
    const { width, height } = regionFor(
      { ...VIEW, south: VIEW.north + (0.02 * 9) / 16 },
      5120,
      2880,
    );
    expect(width * height).toBeLessThanOrEqual(700_000);
  });

  it('stays on the map: no higher than its top, its middle on the first copy of the world', () => {
    const polar = regionFor({ west: 0.4, east: 0.6, north: 0, south: 0.1, zoom: 3 }, 800, 400);
    expect(polar.y).toBe(0);
    expect(polar.y + polar.height * polar.step).toBeLessThanOrEqual(1);
    const pacific = regionFor({ ...VIEW, west: 0.995, east: 1.015 }, 800, 600);
    expect(pacific.x + (pacific.width * pacific.step) / 2).toBeCloseTo(0.005, 4);
  });

  it('keeps its middle on the world when the map is centred on 180°', () => {
    // MapLibre refuses a picture whose middle is even a hair off the world's first copy.
    for (const centre of [0, 1, -1, 1e-9, 1 - 1e-9]) {
      for (const width of [390, 1440, 1441]) {
        const view = { ...VIEW, west: centre - 0.0333, east: centre + 0.0333 };
        const region = regionFor(view, width, 844);
        const middle = region.x + (region.width * region.step) / 2;
        expect(middle).toBeGreaterThan(0);
        expect(middle).toBeLessThan(1);
      }
    }
  });
});
