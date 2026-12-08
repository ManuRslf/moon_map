import { describe, expect, it } from 'vitest';
import { compassPoint } from './compass';

describe('compassPoint (16-wind)', () => {
  it.each([
    [0, 'N'],
    [11.24, 'N'],
    [11.25, 'NNE'],
    [45, 'NE'],
    [90, 'E'],
    [180, 'S'],
    [202.5, 'SSW'],
    [270, 'W'],
    [348.74, 'NNW'],
    [348.75, 'N'],
    [359.9, 'N'],
  ])('%f° → %s', (azimuth, expected) => {
    expect(compassPoint(azimuth)).toBe(expected);
  });

  it('normalises angles outside [0, 360)', () => {
    expect(compassPoint(-90)).toBe('W');
    expect(compassPoint(720)).toBe('N');
    expect(compassPoint(-0.1)).toBe('N');
  });
});
