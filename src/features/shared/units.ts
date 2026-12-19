import type { Units } from '../../app/store';

/** Exact by definition (international foot and mile). */
const M_PER_FT = 0.3048;
const KM_PER_MI = 1.609344;
export const MM_PER_IN = 25.4;

export const metresToFeet = (m: number) => m / M_PER_FT;
export const feetToMetres = (ft: number) => ft * M_PER_FT;
export const kmToMiles = (km: number) => km / KM_PER_MI;

/** Unit symbol for elevations. */
export const elevationUnit = (units: Units) => (units === 'imperial' ? 'ft' : 'm');
