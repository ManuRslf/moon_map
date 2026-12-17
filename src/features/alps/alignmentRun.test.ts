import { describe, expect, it, vi } from 'vitest';
import { TILE_SIZE, tileId, type TileKey } from '../../core/alps/terrain';
import { localDayBounds } from '../../core/time/zone';
import type { Summit } from '../../core/alps/types';
import type { Observer } from '../../core/types';
import { createAlignmentRunner } from './alignmentRun';
import { summitUnderTheMoon } from './alpsTesting';
import { PARIS } from '../shared/testing/skyAt';

const PLACE: Observer = { latitude: 46.2, longitude: 6.15, elevationM: 400 };
const DAY = localDayBounds(new Date('2026-03-10T12:00:00Z'), 'Europe/Zurich');
const request = (observer: Observer) => ({ observer, refraction: true, day: DAY, aroundDeg: 3 });
/** Every tile asked for, flat at `groundM`. */
const flatTiles = (groundM: number) =>
  vi.fn((keys: TileKey[]) =>
    Promise.resolve(
      new Map(keys.map((key) => [tileId(key), new Float32Array(TILE_SIZE ** 2).fill(groundM)])),
    ),
  );

describe('createAlignmentRunner', () => {
  it('finds no summit in range after reading only the ground under the observer', async () => {
    const runner = createAlignmentRunner({
      loadPeaks: () => Promise.resolve([summitUnderTheMoon(PLACE, DAY)]),
    });
    const fetchTiles = flatTiles(35);
    await expect(runner.run(request(PARIS), fetchTiles)).resolves.toEqual({
      status: 'out-of-range',
    });
    expect(fetchTiles).toHaveBeenCalledTimes(1);
    expect(fetchTiles.mock.calls[0]?.[0].every((key) => key.z === 12)).toBe(true);
  });

  it('places the summits from the ground under the observer when the place says lower', async () => {
    // A fresh map tap says 0 m until the elevation lookup answers (and stays 0 if it fails). Up
    // here the ground is at 1600 m: a summit 10 km off lines up with the Moon seen from there.
    const high: Observer = { latitude: 46.02, longitude: 7.75, elevationM: 1600 };
    const summit = summitUnderTheMoon(high, DAY, 10);
    const runner = createAlignmentRunner({ loadPeaks: () => Promise.resolve([summit]) });
    const result = await runner.run(request({ ...high, elevationM: 0 }), flatTiles(1600));
    expect(result.status === 'ready' && result.summits.map((s) => s.id)).toEqual([summit.id]);
  });

  it('a superseded run stops at its next wait and leaves the newer place remembered', async () => {
    const peaks = [summitUnderTheMoon(PLACE, DAY)];
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const loadPeaks = vi
      .fn<() => Promise<Summit[]>>()
      .mockReturnValueOnce(gate.then(() => peaks))
      .mockResolvedValue(peaks);
    const runner = createAlignmentRunner({ loadPeaks });
    const fetchTiles = flatTiles(400);
    const older = new AbortController();
    const first = runner.run(request(PLACE), fetchTiles, older.signal);
    older.abort();
    const near = { ...PLACE, latitude: PLACE.latitude + 0.01 };
    await expect(runner.run(request(near), fetchTiles)).resolves.toMatchObject({ status: 'ready' });
    release?.();
    await expect(first).rejects.toThrow();
    const calls = fetchTiles.mock.calls.length;
    await runner.run(request(near), fetchTiles);
    expect(fetchTiles.mock.calls.length).toBe(calls);
  });

  it('fails, rather than ask forever, when a tile it asked for does not come', async () => {
    const runner = createAlignmentRunner({
      loadPeaks: () => Promise.resolve([summitUnderTheMoon(PLACE, DAY)]),
    });
    const fetchTiles = vi.fn(() => Promise.resolve(new Map<string, Float32Array>()));
    await expect(runner.run(request(PLACE), fetchTiles)).rejects.toThrow(/tile/i);
    expect(fetchTiles).toHaveBeenCalledTimes(1);
  });
});
