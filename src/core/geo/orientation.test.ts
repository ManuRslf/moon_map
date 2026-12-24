import { describe, expect, it } from 'vitest';
import { turnBetween } from './angles';
import { alphaFromCompassHeading, pointingHeadingDeg, type DeviceAngles } from './orientation';

const pose = (alphaDeg: number, betaDeg: number, gammaDeg: number): DeviceAngles => ({
  alphaDeg,
  betaDeg,
  gammaDeg,
});
/** Phone lying flat, screen up, its top edge toward `heading`. */
const flat = (heading: number) => pose(alphaFromCompassHeading(heading), 0, 0);
/** Phone held upright in portrait, its back toward `heading`. */
const upright = (heading: number) => pose(alphaFromCompassHeading(heading), 90, 0);

const sameAngle = (actual: number, expected: number) => {
  expect(Math.abs(turnBetween(actual, expected))).toBeLessThan(1e-9);
};

describe('alphaFromCompassHeading', () => {
  it('turns a clockwise compass heading into the counter-clockwise alpha', () => {
    expect(alphaFromCompassHeading(90)).toBe(270);
    expect(alphaFromCompassHeading(0)).toBe(0);
    expect(alphaFromCompassHeading(360)).toBe(0);
  });
});

describe('pointingHeadingDeg', () => {
  it('follows the top edge of a phone lying flat', () => {
    sameAngle(pointingHeadingDeg(flat(0)), 0);
    sameAngle(pointingHeadingDeg(flat(270)), 270);
    sameAngle(pointingHeadingDeg(pose(0, 30, 0)), 0);
  });

  it('follows the back of a phone held up', () => {
    sameAngle(pointingHeadingDeg(upright(0)), 0);
    sameAngle(pointingHeadingDeg(upright(270)), 270);
    sameAngle(pointingHeadingDeg(pose(0, 60, 0)), 0);
  });

  it('follows the top edge of a phone lying face down', () => {
    sameAngle(pointingHeadingDeg(pose(0, 180, 0)), 180);
  });

  it('follows the back of a phone held sideways', () => {
    // Turned counter-clockwise (right edge up), back toward the north.
    sameAngle(pointingHeadingDeg(pose(90, 0, -90)), 0);
  });
});
