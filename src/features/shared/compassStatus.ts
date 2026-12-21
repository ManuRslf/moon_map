import { turnBetween } from '../../core/geo/angles';
import { compassPoint } from '../../core/geo/compass';
import type { HorizonDirection } from '../../core/types';
import type { CompassState } from './compassSensor';

/** Whether a direction lies within the beam. */
export function facesAzimuth(
  headingDeg: number,
  halfWidthDeg: number,
  azimuthDeg: number,
): boolean {
  return Math.abs(turnBetween(headingDeg, azimuthDeg)) <= halfWidthDeg;
}

/** The line under the round buttons (map or 3D view) while the compass is on. */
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
