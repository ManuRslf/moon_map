import {
  AngleBetween,
  Body,
  DEG2RAD,
  GeoVector,
  MoonPhase,
  ObserverVector,
  Vector,
  type AstroTime,
} from 'astronomy-engine';
import { normalizeAngle } from '../geo/angles';
import type { Observer } from '../types';
import { toAstroObserver } from './moon';

export type PhaseName =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';

export interface MoonIllumination {
  /** Fraction of the disk lit by the Sun as seen by the observer, [0, 1]. */
  illuminatedFraction: number;
  /** Sun–Moon–observer angle in degrees (0 = full, 180 = new). */
  phaseAngleDeg: number;
  /** Geocentric Moon − Sun ecliptic longitude, [0, 360): 0 new, 90 first quarter, 180 full. */
  elongationLonDeg: number;
  phaseName: PhaseName;
  waxing: boolean;
}

/** A principal phase is named within ±1 mean day (360° / 29.53 d ≈ 12.19°) of its instant. */
const PRINCIPAL_HALF_WIDTH_DEG = 360 / 29.530589;

const PRINCIPAL: [number, PhaseName][] = [
  [0, 'new'],
  [90, 'first-quarter'],
  [180, 'full'],
  [270, 'last-quarter'],
  [360, 'new'],
];

export function phaseNameFor(elongationLonDeg: number): PhaseName {
  const lon = normalizeAngle(elongationLonDeg);
  for (const [center, name] of PRINCIPAL) {
    if (Math.abs(lon - center) <= PRINCIPAL_HALF_WIDTH_DEG) return name;
  }
  if (lon < 90) return 'waxing-crescent';
  if (lon < 180) return 'waxing-gibbous';
  if (lon < 270) return 'waning-gibbous';
  return 'waning-crescent';
}

function minus(a: Vector, b: Vector, t: AstroTime): Vector {
  return new Vector(a.x - b.x, a.y - b.y, a.z - b.z, t);
}

/** Moon illumination as seen by `observer` (topocentric phase angle, not geocentric). */
export function moonIllumination(observer: Observer, instant: Date): MoonIllumination {
  const moon = GeoVector(Body.Moon, instant, true);
  const sun = GeoVector(Body.Sun, instant, true);
  const site = ObserverVector(instant, toAstroObserver(observer), false);
  const phaseAngleDeg = AngleBetween(minus(site, moon, moon.t), minus(sun, moon, moon.t));
  const elongationLonDeg = MoonPhase(instant);
  return {
    illuminatedFraction: (1 + Math.cos(phaseAngleDeg * DEG2RAD)) / 2,
    phaseAngleDeg,
    elongationLonDeg,
    phaseName: phaseNameFor(elongationLonDeg),
    waxing: elongationLonDeg > 0 && elongationLonDeg < 180,
  };
}
