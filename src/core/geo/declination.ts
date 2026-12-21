import type { GeoPoint } from '../types';
import { WMM2025_COEFFICIENTS, WMM2025_EPOCH } from './wmm2025';

const DEG = Math.PI / 180;
const MAX_DEGREE = 12;
/** WMM's geomagnetic reference radius, km. */
const REFERENCE_RADIUS_KM = 6371.2;
/** WGS-84 semi-major axis (km) and first eccentricity squared. */
const WGS84_A_KM = 6378.137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);
/** The model is valid for five years from its epoch; outside, it is held at its edges. */
const VALID_YEARS = 5;

/** Entry [n][m] of a triangular table: 0 above the diagonal (m > n), as in the recurrences. */
function at(table: number[][], n: number, m: number): number {
  return table[n]?.[m] ?? 0;
}

/** Schmidt semi-normalisation factors S[n][m] (geomag.c's recurrence). */
const SCHMIDT: number[][] = (() => {
  const s: number[][] = [[1]];
  let first = 1;
  for (let n = 1; n <= MAX_DEGREE; n++) {
    first *= (2 * n - 1) / n;
    let factor = first;
    const row = [factor];
    for (let m = 1; m <= n; m++) {
      factor *= Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
      row.push(factor);
    }
    s.push(row);
  }
  return s;
})();

function decimalYear(instant: Date): number {
  const year = instant.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (instant.getTime() - start) / (end - start);
}

/**
 * Magnetic declination (degrees, east positive) from the World Magnetic Model 2025: the angle from
 * true north to magnetic north. A compass heading + declination = a true heading.
 */
export function magneticDeclinationDeg(point: GeoPoint, instant: Date, heightKm = 0): number {
  const years =
    Math.min(Math.max(decimalYear(instant), WMM2025_EPOCH), WMM2025_EPOCH + VALID_YEARS) -
    WMM2025_EPOCH;

  // Geodetic → geocentric spherical coordinates.
  const lat = point.latitude * DEG;
  const lon = point.longitude * DEG;
  const sinLat = Math.sin(lat);
  const rc = WGS84_A_KM / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const p = (rc + heightKm) * Math.cos(lat);
  const z = (rc * (1 - WGS84_E2) + heightKm) * sinLat;
  const r = Math.hypot(p, z);
  const geocentricLat = Math.asin(z / r);
  const cosTheta = Math.sin(geocentricLat); // θ: geocentric colatitude
  const sinTheta = Math.cos(geocentricLat);

  // Gauss-normalised associated Legendre functions P[n][m] and dP/dθ.
  const P: number[][] = [[1]];
  const dP: number[][] = [[0]];
  for (let n = 1; n <= MAX_DEGREE; n++) {
    const rowP: number[] = [];
    const rowD: number[] = [];
    for (let m = 0; m <= n; m++) {
      const p1 = at(P, n - 1, m);
      const d1 = at(dP, n - 1, m);
      if (n === m) {
        const pd = at(P, n - 1, m - 1);
        const dd = at(dP, n - 1, m - 1);
        rowP.push(sinTheta * pd);
        rowD.push(sinTheta * dd + cosTheta * pd);
      } else if (n === 1) {
        rowP.push(cosTheta * p1);
        rowD.push(cosTheta * d1 - sinTheta * p1);
      } else {
        const k = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
        const p2 = at(P, n - 2, m);
        const d2 = at(dP, n - 2, m);
        rowP.push(cosTheta * p1 - k * p2);
        rowD.push(cosTheta * d1 - sinTheta * p1 - k * d2);
      }
    }
    P.push(rowP);
    dP.push(rowD);
  }

  // Field in geocentric north (X'), east (Y') and down (Z') components.
  let north = 0;
  let east = 0;
  let down = 0;
  for (const [n, m, g0, h0, gDot, hDot] of WMM2025_COEFFICIENTS) {
    const scale = at(SCHMIDT, n, m);
    const g = (g0 + years * gDot) * scale;
    const h = (h0 + years * hDot) * scale;
    const ratio = (REFERENCE_RADIUS_KM / r) ** (n + 2);
    const cosM = Math.cos(m * lon);
    const sinM = Math.sin(m * lon);
    const pnm = at(P, n, m);
    const dpnm = at(dP, n, m);
    north += ratio * (g * cosM + h * sinM) * dpnm;
    east += ratio * m * (g * sinM - h * cosM) * pnm;
    down -= ratio * (n + 1) * (g * cosM + h * sinM) * pnm;
  }
  east /= sinTheta;

  // Rotate north from the geocentric to the geodetic frame (east is unchanged).
  const psi = geocentricLat - lat;
  const geodeticNorth = north * Math.cos(psi) - down * Math.sin(psi);
  return Math.atan2(east, geodeticNorth) / DEG;
}
