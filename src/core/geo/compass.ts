import { normalizeAngle } from './angles';

const POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export type CompassPoint = (typeof POINTS)[number];

/** 16-wind compass point for an azimuth in degrees (true north = 0, clockwise). */
export function compassPoint(azimuthDeg: number): CompassPoint {
  const index = Math.floor(normalizeAngle(azimuthDeg) / 22.5 + 0.5) % 16;
  /* v8 ignore next -- defensive only: index is always in [0, 15] by construction */
  return POINTS[index] ?? 'N';
}
