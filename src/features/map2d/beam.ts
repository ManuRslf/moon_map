import { turnBetween } from '../../core/geo/angles';
import { compassPoint } from '../../core/geo/compass';
import { geodesicDestination } from '../../core/geo/geodesic';
import type { GeoPoint, HorizonDirection } from '../../core/types';
import type { CompassState } from '../shared/compassSensor';

/** Points along the beam's far end: one every 2° at least. */
const ARC_STEP_DEG = 2;

/**
 * The compass beam as a closed ring: from the place, out along heading − half-width, round the
 * far end, back along heading + half-width. Edges are short enough on screen to draw straight.
 */
export function beamPolygon(
  from: GeoPoint,
  headingDeg: number,
  halfWidthDeg: number,
  lengthKm: number,
): GeoPoint[] {
  const steps = Math.max(1, Math.ceil((2 * halfWidthDeg) / ARC_STEP_DEG));
  const arc: GeoPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = headingDeg - halfWidthDeg + (2 * halfWidthDeg * i) / steps;
    arc.push(geodesicDestination(from, bearing, lengthKm));
  }
  return [from, ...arc, from];
}

/** Whether a direction lies within the beam. */
export function facesAzimuth(
  headingDeg: number,
  halfWidthDeg: number,
  azimuthDeg: number,
): boolean {
  return Math.abs(turnBetween(headingDeg, azimuthDeg)) <= halfWidthDeg;
}

/** The line under the map's buttons while the compass is on. */
export function compassStatus(state: CompassState, moon: HorizonDirection): string {
  switch (state.status) {
    case 'off':
      return '';
    case 'waiting':
      return 'Turning on the compass…';
    case 'unavailable':
      return state.message;
    case 'on': {
      const { headingDeg, halfWidthDeg } = state.reading;
      if (!facesAzimuth(headingDeg, halfWidthDeg, moon.azimuthDeg)) {
        return `Pointing ${compassPoint(headingDeg)}`;
      }
      return moon.altitudeDeg >= 0 ? 'Facing the Moon' : 'Facing the Moon, below the horizon';
    }
  }
}

/** The GeoJSON we emit for the beam (one polygon). */
export interface BeamFeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: { facing: boolean };
    geometry: { type: 'Polygon'; coordinates: [number, number][][] };
  }[];
}

export function toBeamCollection(ring: GeoPoint[], facing: boolean): BeamFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { facing },
        geometry: { type: 'Polygon', coordinates: [ring.map((p) => [p.longitude, p.latitude])] },
      },
    ],
  };
}
