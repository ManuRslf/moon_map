import { normalizeAngle } from './angles';

const DEG = Math.PI / 180;
/** Beyond this tilt from the horizontal, the back of the phone points at the ground or sky. */
const BACK_AXIS_MAX_TILT_DEG = 45;

type Vec3 = readonly [number, number, number];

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

const BACK: Vec3 = [0, 0, -1];

/**
 * Where the phone points, as a heading: its back when held up (back within 45° of horizontal). Flat
 * in the hand its back sees only the ground, so the top of the screen says it; raised to look at the
 * sky overhead, the bottom of the screen does. The three agree where one takes over from another.
 * `screenAngleDeg`: how far the page has turned on the screen (`screen.orientation.angle`).
 */
export function pointingHeadingDeg(angles: DeviceAngles, screenAngleDeg = 0): number {
  const back = toEarth(angles, BACK);
  const useBack = Math.abs(back[2]) <= Math.sin(BACK_AXIS_MAX_TILT_DEG * DEG);
  const side = back[2] > 0 ? -1 : 1;
  const forward: Vec3 = [
    side * Math.sin(screenAngleDeg * DEG),
    side * Math.cos(screenAngleDeg * DEG),
    0,
  ];
  const [east, north] = useBack ? back : toEarth(angles, forward);
  return normalizeAngle(Math.atan2(east, north) / DEG);
}
