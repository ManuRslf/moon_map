import { describe, expect, it } from 'vitest';
import { normalizeAngle } from './angles';

describe('normalizeAngle', () => {
  it.each([
    [0, 0],
    [359.5, 359.5],
    [360, 0],
    [725, 5],
    [-10, 350],
    [-360, 0],
    [-725, 355],
  ])('%f° → %f°', (input, expected) => {
    expect(normalizeAngle(input)).toBeCloseTo(expected, 12);
  });

  it('wraps into [0, period) for other periods (hours of right ascension)', () => {
    expect(normalizeAngle(-1, 24)).toBe(23);
    expect(normalizeAngle(24, 24)).toBe(0);
    expect(normalizeAngle(25.5, 24)).toBe(1.5);
  });

  it('never returns −0', () => {
    expect(Object.is(normalizeAngle(-360), 0)).toBe(true);
  });
});
