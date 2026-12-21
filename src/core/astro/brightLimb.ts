import { normalizeAngle } from '../geo/angles';
import { horizonToEnu } from '../geo/enu';
import type { HorizonDirection } from '../types';

const DEG = Math.PI / 180;

/**
 * Which way the Moon's lit side faces, as seen by someone facing the Moon: degrees clockwise from
 * the sky's "up" at the Moon (0 = top, 90 = right), toward the Sun along the sky.
 */
export function brightLimbAngleDeg(moon: HorizonDirection, sun: HorizonDirection): number {
  const m = horizonToEnu(moon);
  const s = horizonToEnu(sun);
  // Up on the sky at the Moon: world up without its part along m; right = m × up.
  const up = [-m[2] * m[0], -m[2] * m[1], 1 - m[2] * m[2]] as const;
  const right = [
    m[1] * up[2] - m[2] * up[1],
    m[2] * up[0] - m[0] * up[2],
    m[0] * up[1] - m[1] * up[0],
  ];
  const along = s[0] * m[0] + s[1] * m[1] + s[2] * m[2];
  const toward = [s[0] - along * m[0], s[1] - along * m[1], s[2] - along * m[2]] as const;
  const x = toward[0] * (right[0] ?? 0) + toward[1] * (right[1] ?? 0) + toward[2] * (right[2] ?? 0);
  const y = toward[0] * up[0] + toward[1] * up[1] + toward[2] * up[2];
  return normalizeAngle(Math.atan2(x, y) / DEG);
}
