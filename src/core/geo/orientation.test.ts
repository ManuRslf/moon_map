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

  it('keeps its direction while it is raised to a Moon high in the sky, and past it', () => {
    // From flat in the hand, up to the horizon (90) and on to straight overhead (180).
    for (const beta of [0, 20, 44, 46, 90, 120, 134, 136, 150, 179]) {
      sameAngle(pointingHeadingDeg(pose(300, beta, 0)), 60);
    }
  });

  it('goes by the top of the screen, not of the phone, once the screen has turned', () => {
    // Flat, its own top edge toward the west: turned left a quarter, what is up on screen is north.
    sameAngle(pointingHeadingDeg(flat(270), 90), 0);
    sameAngle(pointingHeadingDeg(flat(90), 270), 0);
    // Held up, the back points where it points.
    sameAngle(pointingHeadingDeg(pose(90, 0, -90), 90), 0);
  });

  it('follows the back of a phone held sideways', () => {
    // Turned counter-clockwise (right edge up), back toward the north.
    sameAngle(pointingHeadingDeg(pose(90, 0, -90)), 0);
  });
});
