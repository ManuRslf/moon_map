/**
 * Seeing a distant summit: how high it appears over a curved Earth, how far one can see at all,
 * and whether terrain in front of it gets in the way. Heights in metres above sea level,
 * distances in metres along the ground, angles in degrees.
 */

/** Mean Earth radius (IUGG), metres. */
export const EARTH_RADIUS_M = 6_371_008.8;

/**
 * Standard terrestrial refraction coefficient: light near the ground bends with the Earth's
 * curvature by about 0.13 of it. A typical value; real air varies (part of the terrain margin).
 */
const REFRACTION_K = 0.13;

/** A standing observer's eyes above the ground. */
export const EYE_HEIGHT_M = 1.7;

const DEG = Math.PI / 180;

/**
 * Radius of the sphere over which light travels in straight lines: the Earth's own without
 * refraction (airless, like the Moon's position), larger with it (the air bends light downwards).
 */
export function effectiveRadiusM(refraction: boolean): number {
  return EARTH_RADIUS_M / (1 - (refraction ? REFRACTION_K : 0));
}

/**
 * Angle above the horizontal at which a point `distanceM` away (along the ground) and
 * `targetHeightM` high is seen from an eye `eyeHeightM` high. Exact on the effective sphere.
 */
export function apparentElevationDeg(
  distanceM: number,
  targetHeightM: number,
  eyeHeightM: number,
  refraction: boolean,
): number {
  const r = effectiveRadiusM(refraction);
  const theta = distanceM / r;
  const target = r + targetHeightM;
  // (R + h)·cos θ − (R + h0), written without subtracting two Earth-sized numbers.
  const rise = targetHeightM - eyeHeightM - target * 2 * Math.sin(theta / 2) ** 2;
  return Math.atan2(rise, target * Math.sin(theta)) / DEG;
}

/**
 * The farthest a point `targetHeightM` high can be from an eye `eyeHeightM` high and still be
 * above its horizon: the two horizon distances added (heights below sea level count as 0).
 */
export function maxSightDistanceM(
  eyeHeightM: number,
  targetHeightM: number,
  refraction: boolean,
): number {
  const r = effectiveRadiusM(refraction);
  const horizon = (h: number) => Math.sqrt(2 * r * Math.max(h, 0));
  return horizon(eyeHeightM) + horizon(targetHeightM);
}

export type Visibility = 'visible' | 'borderline' | 'hidden';

/** The terrain data's height error far from the eye (SRTM/EU-DEM in steep terrain), metres. */
const TERRAIN_ERROR_M = 30;
/** Within this distance the error relative to the eye's own ground grows from 0 to the full. */
const ERROR_RAMP_M = 5000;

/**
 * How far off the terrain data may be at `distanceM` from the eye, relative to the eye's own
 * ground (the same data): small nearby, where both read the same slope; the full error beyond
 * `ERROR_RAMP_M`.
 */
export function terrainErrorM(distanceM: number): number {
  return TERRAIN_ERROR_M * Math.min(1, distanceM / ERROR_RAMP_M);
}

/** How far before a summit its own top (its crown) may reach. */
const CROWN_M = 300;

/**
 * Whether a terrain sample is the summit's own crown: within `CROWN_M` before it and within the
 * data's error of its height. The crown never hides its summit: from afar, a dome's flat top
 * read a few metres high would otherwise hide its own highest point.
 */
export function isCrown(
  distanceM: number,
  heightM: number,
  targetDistanceM: number,
  targetHeightM: number,
): boolean {
  return (
    targetDistanceM - distanceM < CROWN_M && Math.abs(heightM - targetHeightM) <= TERRAIN_ERROR_M
  );
}

/** Ground height at a distance along the sight line. */
export interface ProfileSample {
  distanceM: number;
  heightM: number;
}

/**
 * The eye: on the higher of the place's elevation and the terrain data under it (the two sources
 * differ by metres, and ground read higher than the eye right beside it would hide everything),
 * plus a person's height.
 */
export function eyeHeightM(elevationM: number, groundM: number): number {
  return Math.max(elevationM, groundM) + EYE_HEIGHT_M;
}

/** What a sight line from the eye to a summit is judged by. */
export interface SightRules {
  targetDistanceM: number;
  targetHeightM: number;
  eyeHeightM: number;
  refraction: boolean;
  /** Ground this close to the eye is its own: ignored. */
  guardStartM: number;
  /** Ground this close to the summit is its shoulders: ignored. */
  guardEndM: number;
}

/** One sight line, judged sample by sample outwards from the eye. */
export interface SightLine {
  /**
   * Folds in the ground at `distanceM` (ignored within the guards and on the summit's crown).
   * True once that ground surely hides the summit: nothing further on can change it.
   */
  add: (distanceM: number, heightM: number) => boolean;
  /**
   * The answer from the ground so far: visible when the summit stands above the terrain even if
   * that is higher by its error; hidden when below it even if it is lower by its error;
   * borderline otherwise (the data can't tell: "may be hidden"). `clearanceDeg` is how far the
   * summit stands above the highest terrain as read (negative: below it).
   */
  result: () => { visibility: Visibility; clearanceDeg: number };
}

/** A sight line under `rules`, the same for the app's tiles and for a sampled profile. */
export function sightLine(rules: SightRules): SightLine {
  const { targetDistanceM, targetHeightM, eyeHeightM: eye, refraction, guardStartM } = rules;
  const endM = targetDistanceM - rules.guardEndM;
  const targetDeg = apparentElevationDeg(targetDistanceM, targetHeightM, eye, refraction);
  // The highest angles of the terrain in front: as read, and if it is higher or lower by its error.
  let [nominalDeg, upperDeg, lowerDeg] = [-Infinity, -Infinity, -Infinity];
  return {
    add(distanceM, heightM) {
      if (distanceM <= guardStartM || distanceM >= endM) return false;
      if (isCrown(distanceM, heightM, targetDistanceM, targetHeightM)) return false;
      const error = terrainErrorM(distanceM);
      const at = (h: number) => apparentElevationDeg(distanceM, h, eye, refraction);
      nominalDeg = Math.max(nominalDeg, at(heightM));
      upperDeg = Math.max(upperDeg, at(heightM + error));
      lowerDeg = Math.max(lowerDeg, at(heightM - error));
      return targetDeg < lowerDeg;
    },
    result() {
      let visibility: Visibility = 'borderline';
      if (targetDeg > upperDeg) visibility = 'visible';
      else if (targetDeg < lowerDeg) visibility = 'hidden';
      return { visibility, clearanceDeg: targetDeg - nominalDeg };
    },
  };
}

/** Whether the terrain along `profile` hides the summit: see `SightLine`. */
export function lineOfSight(input: SightRules & { profile: readonly ProfileSample[] }): {
  visibility: Visibility;
  clearanceDeg: number;
} {
  const line = sightLine(input);
  for (const { distanceM, heightM } of input.profile) line.add(distanceM, heightM);
  return line.result();
}
