import type { HorizonDirection, Vec3 } from '../types';
import { normalizeAngle } from './angles';

const DEG = Math.PI / 180;

/** Unit vector (east, north, up) toward a direction in the sky. */
export function horizonToEnu({ azimuthDeg, altitudeDeg }: HorizonDirection): Vec3 {
  const az = azimuthDeg * DEG;
  const alt = altitudeDeg * DEG;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
}

/** Direction of an east-north-up vector of any length; straight up or down reads as azimuth 0. */
export function enuToHorizon([east, north, up]: Vec3): HorizonDirection {
  const length = Math.hypot(east, north, up);
  return {
    azimuthDeg: normalizeAngle(Math.atan2(east, north) / DEG),
    altitudeDeg: Math.asin(Math.max(-1, Math.min(1, up / length))) / DEG,
  };
}
