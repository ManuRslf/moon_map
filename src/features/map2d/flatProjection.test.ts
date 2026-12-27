import { describe, expect, it } from 'vitest';
import { flatProjection } from './flatProjection';

const MIDDLE = { x: 200, y: 300 };
const world = 512 * 2 ** 10;

describe('flatProjection', () => {
  it('puts the centre in the middle, east to the right and north up', () => {
    const project = flatProjection({ latitude: 46, longitude: 7 }, MIDDLE, 10);
    expect(project({ latitude: 46, longitude: 7 })).toEqual(MIDDLE);
    const { x, y } = project({ latitude: 46.1, longitude: 7.1 });
    expect(x).toBeCloseTo(200 + (0.1 / 360) * world, 6);
    expect(y).toBeLessThan(300);
  });

  it('finds a place just across the 180° meridian beside the centre, not a world away', () => {
    const project = flatProjection({ latitude: -17, longitude: -179.9 }, MIDDLE, 10);
    const { x } = project({ latitude: -17, longitude: 179.9 });
    expect(x).toBeCloseTo(200 - (0.2 / 360) * world, 6);
  });

  it('keeps what goes with a place on its side of the world', () => {
    const project = flatProjection({ latitude: -17, longitude: -179.9 }, MIDDLE, 0);
    const place = { latitude: -17, longitude: 90 };
    const beside = { latitude: -17, longitude: -10 };
    // On its own the second would be nearer the other way round.
    expect(project(beside).x).toBeGreaterThan(200);
    expect(project(beside, place).x).toBeCloseTo(project(place).x - (100 / 360) * 512, 6);
  });

  it('draws the poles at the edge of the map', () => {
    const project = flatProjection({ latitude: -85, longitude: 0 }, MIDDLE, 2);
    const { y } = project({ latitude: -90, longitude: 0 });
    expect(y).toBe(project({ latitude: -85.05112877980659, longitude: 0 }).y);
    expect(y).toBeLessThan(400);
  });

  it('turns with the map: the direction it faces is up', () => {
    const north = flatProjection({ latitude: 46, longitude: 7 }, MIDDLE, 10);
    const east = flatProjection({ latitude: 46, longitude: 7 }, MIDDLE, 10, 90);
    const toTheEast = { latitude: 46, longitude: 7.1 };
    const far = north(toTheEast).x - MIDDLE.x;
    expect(east(toTheEast).x).toBeCloseTo(MIDDLE.x, 6);
    expect(east(toTheEast).y).toBeCloseTo(MIDDLE.y - far, 6);
    // And north is then on the left.
    expect(east({ latitude: 46.1, longitude: 7 }).x).toBeLessThan(MIDDLE.x);
  });
});
