import { describe, expect, it } from 'vitest';
import { flightMs } from './flight';

describe('flightMs', () => {
  const SCREEN = 390;

  it('takes longer the further it goes, but never as long as to make one wait', () => {
    const [near, town, country, world] = [1, 10, 140, 1600].map((screens) =>
      flightMs(screens * SCREEN, SCREEN),
    ) as [number, number, number, number];
    expect(near).toBeGreaterThanOrEqual(1000);
    expect(town).toBeGreaterThan(near);
    expect(country).toBeGreaterThan(town);
    expect(world).toBeGreaterThan(country);
    expect(world).toBeLessThanOrEqual(3200);
  });

  it('goes as fast on a large screen as on a small one, seen from the screen', () => {
    expect(flightMs(5 * 1440, 1440)).toBe(flightMs(5 * SCREEN, SCREEN));
  });

  it('has an end on a map without a size', () => {
    expect(flightMs(100, 0)).toBe(3200);
  });
});
