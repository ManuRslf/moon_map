import { describe, expect, it } from 'vitest';
import { cloudsAt, layersAt } from './clouds';
import type { PlaceForecast } from './types';

const HOUR = 3_600_000;
const START = Date.parse('2026-12-20T00:00:00Z');

/** A forecast whose hour `k` has the cover `perHour[k]` (one value a run). */
function forecast(perHour: readonly (readonly (number | null)[])[]): PlaceForecast {
  const hours = perHour.map((_, k) => START + k * HOUR);
  const runs = perHour[0]?.length ?? 0;
  const series = (base: number) => hours.map((_, k) => base + k);
  return {
    hours,
    members: Array.from({ length: runs }, (_, m) => perHour.map((hour) => hour[m] ?? null)),
    layers: {
      low: series(10),
      mid: series(20),
      high: series(30),
      rainMm: series(0),
      visibilityM: series(1000),
      code: series(0),
    },
    runAt: new Date(START),
    layersRunAt: new Date(START),
  };
}
const at = (hours: number, minutes = 0) => new Date(START + hours * HOUR + minutes * 60_000);

describe('cloudsAt', () => {
  it('counts the runs under 30% cloud as clear', () => {
    expect(cloudsAt(forecast([[0, 29, 30, 100]]), at(0))?.clearChance).toBe(0.5);
  });

  it('gives the middle value and the range of 8 runs in 10', () => {
    const runs = Array.from({ length: 51 }, (_, k) => (k * 7) % 51); // 0–50, shuffled
    expect(cloudsAt(forecast([runs]), at(0))).toEqual({
      clearChance: 30 / 51,
      median: 25,
      low10: 5,
      high90: 45,
    });
  });

  it('answers for the nearest hour', () => {
    const f = forecast([[0], [50], [100]]);
    expect(cloudsAt(f, at(1, 29))?.median).toBe(50);
    expect(cloudsAt(f, at(1, 30))?.median).toBe(100);
  });

  it('has no answer outside the forecast, or for an hour without data', () => {
    const f = forecast([[0], [null], [100]]);
    expect(cloudsAt(f, at(0, -31))).toBeNull();
    expect(cloudsAt(f, at(1))).toBeNull();
    expect(cloudsAt(f, at(2, 29))?.median).toBe(100);
    expect(cloudsAt(f, at(2, 31))).toBeNull();
    expect(cloudsAt(forecast([]), at(0))).toBeNull();
  });

  it('leaves runs without data out of the share', () => {
    expect(cloudsAt(forecast([[0, null, 100]]), at(0))?.clearChance).toBe(0.5);
  });
});

describe('layersAt', () => {
  it('gives the nearest hour of each series', () => {
    expect(layersAt(forecast([[0], [0]]), at(1, 10))).toEqual({
      low: 11,
      mid: 21,
      high: 31,
      rainMm: 1,
      visibilityM: 1001,
      code: 1,
    });
  });

  it('is null outside the forecast, or when the hour has no data at all', () => {
    const f = forecast([[0], [0]]);
    expect(layersAt(f, at(3))).toBeNull();
    const none = [null, null];
    const empty = { low: none, mid: none, high: none, rainMm: none, visibilityM: none, code: none };
    expect(layersAt({ ...f, layers: empty }, at(0))).toBeNull();
    expect(layersAt({ ...f, layers: { ...empty, rainMm: [2, 2] } }, at(0))).toMatchObject({
      low: null,
      rainMm: 2,
    });
  });
});
