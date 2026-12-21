import { describe, expect, it } from 'vitest';
import { brightLimbAngleDeg } from './brightLimb';

const dir = (azimuthDeg: number, altitudeDeg: number) => ({ azimuthDeg, altitudeDeg });

describe('brightLimbAngleDeg', () => {
  it('puts the lit side on the right for a Moon in the south and the Sun in the west', () => {
    // Facing south, west is on the right.
    expect(brightLimbAngleDeg(dir(180, 0), dir(270, 0))).toBeCloseTo(90, 9);
  });

  it('puts the lit side on the left for the Sun in the east', () => {
    expect(brightLimbAngleDeg(dir(180, 0), dir(90, 0))).toBeCloseTo(270, 9);
  });

  it('is 0 with the Sun straight above the Moon and 180 straight below', () => {
    expect(brightLimbAngleDeg(dir(100, 20), dir(100, 60))).toBeCloseTo(0, 9);
    expect(brightLimbAngleDeg(dir(100, 20), dir(100, -30))).toBeCloseTo(180, 9);
  });

  it('stays in [0, 360)', () => {
    const angle = brightLimbAngleDeg(dir(200, 35), dir(150, -5));
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThan(360);
  });
});
