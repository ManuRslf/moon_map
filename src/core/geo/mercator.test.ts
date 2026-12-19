import { describe, expect, it } from 'vitest';
import { fromMercator, MERCATOR_MAX_LATITUDE, toMercator } from './mercator';

describe('Web Mercator', () => {
  it('runs from 0 to 1, west to east and north to south', () => {
    expect(toMercator({ latitude: 0, longitude: 0 })).toEqual({ x: 0.5, y: 0.5 });
    const corner = toMercator({ latitude: MERCATOR_MAX_LATITUDE, longitude: -180 });
    expect(corner.x).toBe(0);
    expect(corner.y).toBeCloseTo(0, 9);
  });

  it('goes back to the same point, whatever the copy of the world', () => {
    for (const point of [
      { latitude: 46.2096, longitude: 6.1503 },
      { latitude: -77.8, longitude: 166.7 },
    ]) {
      const { x, y } = toMercator(point);
      for (const copy of [-1, 0, 2]) {
        const back = fromMercator({ x: x + copy, y });
        expect(back.latitude).toBeCloseTo(point.latitude, 9);
        expect(back.longitude).toBeCloseTo(point.longitude, 9);
      }
    }
  });
});
