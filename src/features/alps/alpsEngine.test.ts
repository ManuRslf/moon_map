import { describe, expect, it, vi } from 'vitest';
import type { SummitCell } from '../../core/alps/reach';
import type { Summit } from '../../core/alps/types';
import { geodesicDestination, geodesicInverse } from '../../core/geo/geodesic';
import { localDayBounds } from '../../core/time/zone';
import type { Observer } from '../../core/types';
import { createAlignmentRunner } from './alignmentRun';
import { createAlpsEngine, type AlpsState } from './alpsEngine';
import { flatTerrain, summitUnderTheMoon } from './alpsTesting';
import { PARIS } from '../shared/testing/skyAt';

const GROUND_M = 400;
const PLACE: Observer = { latitude: 46.2, longitude: 6.15, elevationM: GROUND_M };
const DAY = localDayBounds(new Date('2026-03-10T12:00:00Z'), 'Europe/Zurich');
const NEXT_DAY = localDayBounds(new Date('2026-03-11T12:00:00Z'), 'Europe/Zurich');
const SUMMIT = summitUnderTheMoon(PLACE, DAY);
/** 1 km nearer the summit: the same summit, 24 km away. */
const NEARER: Observer = {
  ...geodesicDestination(PLACE, geodesicInverse(PLACE, SUMMIT).azimuthDeg, 1),
  elevationM: GROUND_M,
};
/** The cells the data script would write for these summits: the highest per 1° cell. */
const CELLS: SummitCell[] = [
  {
    south: Math.floor(SUMMIT.latitude),
    west: Math.floor(SUMMIT.longitude),
    maxHeightM: SUMMIT.heightM,
  },
];

function setup(fail?: Parameters<typeof flatTerrain>[1], now?: () => number) {
  const ground = flatTerrain(GROUND_M, fail);
  const states: AlpsState[] = [];
  const loadPeaks = vi.fn((): Promise<Summit[]> => Promise.resolve([SUMMIT]));
  const runner = createAlignmentRunner({ loadPeaks });
  const run = vi.fn((...args: Parameters<typeof runner.run>) => runner.run(...args));
  const compute = vi.fn(() => ({ run, dispose: vi.fn() }));
  const engine = createAlpsEngine({
    terrain: ground.terrain,
    cells: CELLS,
    compute,
    onState: (state) => states.push(state),
    ...(now ? { now } : {}),
  });
  const statuses = () => states.map((s) => s.status);
  const settled = () =>
    vi.waitFor(() => {
      expect(states.at(-1)?.status).not.toBe('computing');
    });
  const lastReady = () => {
    const last = states.at(-1);
    if (last?.status !== 'ready') throw new Error(`Not ready: ${String(last?.status)}`);
    return last.summits;
  };
  return { engine, ground, states, statuses, settled, lastReady, loadPeaks, compute, run };
}

const input = (
  observer: Observer,
  more: Partial<Parameters<ReturnType<typeof createAlpsEngine>['update']>[0]> = {},
) => ({
  on: true,
  observer,
  refraction: true,
  day: DAY,
  aroundDeg: 3,
  ...more,
});
const later = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('createAlpsEngine', () => {
  it('off: no summits load, no tiles, state off', () => {
    const t = setup();
    t.engine.update(input(PLACE, { on: false }));
    expect(t.states).toEqual([{ status: 'off' }]);
    expect(t.compute).not.toHaveBeenCalled();
    expect(t.loadPeaks).not.toHaveBeenCalled();
    expect(t.ground.calls).toHaveLength(0);
  });

  it('out of range (Paris): no tile is requested, state out-of-range', () => {
    const t = setup();
    t.engine.update(input(PARIS));
    expect(t.states).toEqual([{ status: 'out-of-range' }]);
    expect(t.compute).not.toHaveBeenCalled();
    expect(t.ground.calls).toHaveLength(0);
  });

  it("in range: computing, then ready with the day's summits", async () => {
    const t = setup();
    t.engine.update(input(PLACE));
    expect(t.statuses()).toEqual(['computing']);
    await t.settled();
    expect(t.statuses()).toEqual(['computing', 'ready']);
    const [summit, ...others] = t.lastReady();
    expect(others).toHaveLength(0);
    expect(summit?.name).toBe('Pointe du Test');
    expect(summit?.visibility).toBe('visible');
    expect(summit?.approach.separationDeg).toBeLessThan(0.5);
  });

  it('the same day, place and closeness again: nothing reruns', async () => {
    const t = setup();
    t.engine.update(input(PLACE));
    t.engine.update(input(PLACE));
    await t.settled();
    expect(t.statuses()).toEqual(['computing', 'ready']);
    expect(t.run).toHaveBeenCalledTimes(1);
  });

  it('a place change mid-run aborts it; only the newer result lands', async () => {
    const t = setup();
    t.ground.hold();
    t.engine.update(input(PLACE));
    await vi.waitFor(() => {
      expect(t.ground.calls.length).toBeGreaterThan(0);
    });
    t.engine.update(input(NEARER));
    t.ground.release();
    await t.settled();
    await later();
    expect(t.statuses()).toEqual(['computing', 'computing', 'ready']);
    expect(t.lastReady()[0]?.distanceM).toBeCloseTo(24_000, -1);
  });

  it('one failing tile → failed, no partial summits; the next place retries', async () => {
    let failing = true;
    const t = setup(() => failing);
    t.engine.update(input(PLACE));
    await t.settled();
    expect(t.statuses()).toEqual(['computing', 'failed']);
    failing = false;
    t.engine.update(input(NEARER));
    await t.settled();
    expect(t.statuses()).toEqual(['computing', 'failed', 'computing', 'ready']);
    expect(t.lastReady()).toHaveLength(1);
  });

  it('after a failure the same input is tried again, on a fresh worker, 10 s later', async () => {
    let clock = 0;
    let failing = true;
    const t = setup(
      () => failing,
      () => clock,
    );
    t.engine.update(input(PLACE));
    await t.settled();
    failing = false;
    clock += 9_000;
    t.engine.update(input(PLACE));
    expect(t.statuses()).toEqual(['computing', 'failed']);
    clock += 1_000;
    t.engine.update(input(PLACE));
    await t.settled();
    expect(t.statuses()).toEqual(['computing', 'failed', 'computing', 'ready']);
    expect(t.compute).toHaveBeenCalledTimes(2);
  });

  it('switching off mid-run → off, and the late result is dropped', async () => {
    const t = setup();
    t.ground.hold();
    t.engine.update(input(PLACE));
    await vi.waitFor(() => {
      expect(t.ground.calls.length).toBeGreaterThan(0);
    });
    t.engine.update(input(PLACE, { on: false }));
    t.ground.release();
    await later();
    expect(t.statuses()).toEqual(['computing', 'off']);
  });

  it("a day change reuses the place's sight lines: back to a day already seen, no tile", async () => {
    const t = setup();
    t.engine.update(input(PLACE));
    await t.settled();
    const first = t.lastReady();
    t.engine.update(input(PLACE, { day: NEXT_DAY }));
    await t.settled();
    const fetched = t.ground.calls.length;
    t.engine.update(input(PLACE));
    await t.settled();
    expect(t.ground.calls).toHaveLength(fetched);
    expect(t.lastReady()).toEqual(first);
  });

  it('a closeness change reruns with the new closeness and fetches no tile', async () => {
    const t = setup();
    t.engine.update(input(PLACE));
    await t.settled();
    const fetched = t.ground.calls.length;
    t.engine.update(input(PLACE, { aroundDeg: 1 }));
    await t.settled();
    expect(t.ground.calls).toHaveLength(fetched);
    const [summit] = t.lastReady();
    expect(summit?.weight).toBeCloseTo(1 - (summit?.approach.separationDeg ?? 0) / 2, 9);
  });

  it('dispose stops the run and releases the worker', async () => {
    const t = setup();
    const dispose = vi.fn();
    t.compute.mockImplementation(() => ({ run: t.run, dispose }));
    t.ground.hold();
    t.engine.update(input(PLACE));
    t.engine.dispose();
    t.ground.release();
    await later();
    expect(t.statuses()).toEqual(['computing']);
    expect(dispose).toHaveBeenCalledTimes(1);
  });
});
