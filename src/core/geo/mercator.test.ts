import { describe, expect, it } from 'vitest';
import { fromMercator, MERCATOR_MAX_LATITUDE, onMercatorMap, toMercator } from './mercator';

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

describe('onMercatorMap', () => {
  it('leaves a place on the map as it is, the very same', () => {
    const place = { latitude: 84, longitude: 10 };
    expect(onMercatorMap(place)).toBe(place);
  });

  it('brings a place beyond the map to its edge', () => {
    expect(onMercatorMap({ latitude: -90, longitude: 10 })).toEqual({
      latitude: -MERCATOR_MAX_LATITUDE,
      longitude: 10,
    });
    expect(onMercatorMap({ latitude: 89, longitude: 10 }).latitude).toBe(MERCATOR_MAX_LATITUDE);
  });
});
