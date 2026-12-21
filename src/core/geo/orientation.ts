import type { Vec3 } from '../types';
import { normalizeAngle } from './angles';
import { enuToHorizon } from './enu';

const DEG = Math.PI / 180;
/** Beyond this tilt from the horizontal, the back of the phone points at the ground or sky. */
const BACK_AXIS_MAX_TILT_DEG = 45;
/** Looking within this of straight up or down, the heading comes from the screen's up. */
const VERTICAL = Math.cos(0.5 * DEG);

/**
 * W3C device orientation, absolute: intrinsic Z-X'-Y'' rotations (degrees) taking the earth frame
 * (east, north, up) to the device frame (x right, y toward the top edge, z out of the screen).
 * Alpha turns counter-clockwise from north.
 */
export interface DeviceAngles {
  alphaDeg: number;
  betaDeg: number;
  gammaDeg: number;
}

/** A camera orientation in the east-north-up frame, as Cesium names it. */
export interface ViewAngles {
  /** Clockwise from true north. */
  headingDeg: number;
  /** Above the horizontal (negative: down). */
  pitchDeg: number;
  /** Clockwise turn of the picture's up about the view direction (from the level up). */
  rollDeg: number;
}

/** Safari's `webkitCompassHeading` (clockwise, top edge) as an absolute alpha. */
export function alphaFromCompassHeading(compassHeadingDeg: number): number {
  return normalizeAngle(360 - compassHeadingDeg);
}

/** A device-frame vector, in the east-north-up frame: R = Rz(α)·Rx(β)·Ry(γ) applied to v. */
function toEarth({ alphaDeg, betaDeg, gammaDeg }: DeviceAngles, [x, y, z]: Vec3): Vec3 {
  const [ca, sa] = [Math.cos(alphaDeg * DEG), Math.sin(alphaDeg * DEG)];
  const [cb, sb] = [Math.cos(betaDeg * DEG), Math.sin(betaDeg * DEG)];
  const [cg, sg] = [Math.cos(gammaDeg * DEG), Math.sin(gammaDeg * DEG)];
  // Ry(γ)
  const x1 = cg * x + sg * z;
  const z1 = -sg * x + cg * z;
  // Rx(β)
  const y2 = cb * y - sb * z1;
  const z2 = sb * y + cb * z1;
  // Rz(α)
  return [ca * x1 - sa * y2, sa * x1 + ca * y2, z2];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const BACK: Vec3 = [0, 0, -1];
const TOP: Vec3 = [0, 1, 0];

/**
 * Where the phone points, as a heading: its back when held up (back within 45° of horizontal),
 * else the top edge (lying flat, face up or down).
 */
export function pointingHeadingDeg(angles: DeviceAngles): number {
  const back = toEarth(angles, BACK);
  const useBack = Math.abs(back[2]) <= Math.sin(BACK_AXIS_MAX_TILT_DEG * DEG);
  return enuToHorizon(useBack ? back : toEarth(angles, TOP)).azimuthDeg;
}

/**
 * The view through the phone, like a window: out of its back, with the picture's up from the
 * screen orientation angle (0 portrait, 90 turned counter-clockwise, 270 clockwise).
 */
export function viewFromDevice(angles: DeviceAngles, screenAngleDeg: number): ViewAngles {
  const direction = toEarth(angles, BACK);
  const s = screenAngleDeg * DEG;
  const up = toEarth(angles, [Math.sin(s), Math.cos(s), 0]);
  const { azimuthDeg, altitudeDeg } = enuToHorizon(direction);
  if (Math.abs(direction[2]) >= VERTICAL) {
    // Straight down (or up): the heading is where the picture's up points; no roll.
    const sign = direction[2] < 0 ? 1 : -1;
    const heading = enuToHorizon([sign * up[0], sign * up[1], 0]).azimuthDeg;
    return { headingDeg: heading, pitchDeg: altitudeDeg, rollDeg: 0 };
  }
  // Level up: world up with its component along the view removed; right = direction × level up.
  const along = direction[2];
  const levelUp: Vec3 = [-along * direction[0], -along * direction[1], 1 - along * direction[2]];
  const right = cross(direction, levelUp);
  const roll = Math.atan2(dot(up, right), dot(up, levelUp)) / DEG;
  return { headingDeg: azimuthDeg, pitchDeg: altitudeDeg, rollDeg: roll };
}
