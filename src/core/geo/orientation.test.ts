import { describe, expect, it } from 'vitest';
import { turnBetween } from './angles';
import {
  alphaFromCompassHeading,
  pointingHeadingDeg,
  viewFromDevice,
  type DeviceAngles,
} from './orientation';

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

describe('viewFromDevice', () => {
  it('looks out of the back of an upright phone', () => {
    const view = viewFromDevice(upright(0), 0);
    sameAngle(view.headingDeg, 0);
    expect(view.pitchDeg).toBeCloseTo(0, 9);
    expect(view.rollDeg).toBeCloseTo(0, 9);
    sameAngle(viewFromDevice(upright(270), 0).headingDeg, 270);
  });

  it('looks up when the phone is tilted back', () => {
    expect(viewFromDevice(pose(0, 120, 0), 0).pitchDeg).toBeCloseTo(30, 9);
  });

  it('looks at the ground through a phone lying flat, its top edge giving the heading', () => {
    const view = viewFromDevice(flat(0), 0);
    expect(view.pitchDeg).toBeCloseTo(-90, 9);
    sameAngle(view.headingDeg, 0);
    sameAngle(viewFromDevice(flat(270), 0).headingDeg, 270);
  });

  it('looks straight up through a phone tilted back until it faces down', () => {
    // Tilting back from upright facing north, the top edge comes to point south: still heading 0.
    const view = viewFromDevice(pose(0, 180, 0), 0);
    expect(view.pitchDeg).toBeCloseTo(90, 9);
    sameAngle(view.headingDeg, 0);
    expect(view.rollDeg).toBe(0);
  });

  it('stays level for a phone held sideways, either way round', () => {
    for (const [angles, screenAngle] of [
      [pose(90, 0, -90), 90],
      [pose(270, 0, 90), 270],
    ] as const) {
      const view = viewFromDevice(angles, screenAngle);
      sameAngle(view.headingDeg, 0);
      expect(view.pitchDeg).toBeCloseTo(0, 9);
      expect(view.rollDeg).toBeCloseTo(0, 9);
    }
  });

  it('rolls clockwise (positive) when the screen up turns to the right', () => {
    // An upright portrait phone whose screen says landscape: the picture's up is east.
    expect(viewFromDevice(upright(0), 90).rollDeg).toBeCloseTo(90, 9);
    expect(viewFromDevice(upright(0), 270).rollDeg).toBeCloseTo(-90, 9);
  });
});
