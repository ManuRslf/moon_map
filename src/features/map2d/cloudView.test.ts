import { describe, expect, it } from 'vitest';
import { allRoundView } from './cloudView';

const SIZE = { width: 390, height: 844 };
const px = 1 / (512 * 2 ** 10);

describe('allRoundView', () => {
  it('holds every corner of the screen, whichever way the map is turned', () => {
    const centre = { x: 0.5, y: 0.35 };
    // A card covers the bottom: the map's middle is higher on the screen.
    const middle = { x: 195, y: 300 };
    const { view, side } = allRoundView(centre, middle, SIZE, 10);
    const farthest = Math.hypot(195, 544);
    expect(side).toBe(Math.ceil(2 * farthest));
    expect(view.zoom).toBe(10);
    for (const reach of [
      view.east - centre.x,
      centre.x - view.west,
      view.south - centre.y,
      centre.y - view.north,
    ]) {
      expect(reach).toBeGreaterThanOrEqual((farthest - 0.1) * px);
      expect(reach).toBeLessThan((farthest + 2) * px);
    }
  });

  it('is the same to the last digit after a turn that moved the middle by a hair', () => {
    const middle = { x: 195, y: 422 };
    const before = allRoundView({ x: 0.51234567, y: 0.35 }, middle, SIZE, 12);
    const after = allRoundView({ x: 0.51234567 + 1e-13, y: 0.35 - 1e-13 }, middle, SIZE, 12);
    expect(after).toEqual(before);
  });

  it('stays on the map near its top and bottom edge', () => {
    const { view } = allRoundView({ x: 0.5, y: 0.001 }, { x: 195, y: 422 }, SIZE, 1);
    expect(view.north).toBe(0);
    expect(view.south).toBeLessThanOrEqual(1);
  });
});
