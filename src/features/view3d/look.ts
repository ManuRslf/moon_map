import { normalizeAngle } from '../../core/geo/angles';
import type { HorizonDirection } from '../../core/types';

/** Where the 3D view looks: compass heading, tilt above the horizon, and field of view. */
export interface Look {
  headingDeg: number;
  pitchDeg: number;
  /** Across the longer side of the view, as Cesium's PerspectiveFrustum.fov. */
  fovDeg: number;
}

export const FOV_DEFAULT_DEG = 60;
const FOV_MIN_DEG = 20;
const FOV_MAX_DEG = 90;
/** Never straight up or down: the heading would lose its meaning there. */
const PITCH_LIMIT_DEG = 85;
const KEY_STEP_DEG = 5;
const KEY_ZOOM = 1.25;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Facing the Moon; level with the horizon when the Moon is below it. */
export function initialLook(moon: HorizonDirection): Look {
  return {
    headingDeg: normalizeAngle(moon.azimuthDeg),
    pitchDeg: clamp(moon.altitudeDeg, 0, PITCH_LIMIT_DEG),
    fovDeg: FOV_DEFAULT_DEG,
  };
}

/**
 * The scene follows the finger: dragging it right brings what was on the left into view, and a
 * drag across the long side of the view turns it by the field of view.
 */
export function dragLook(look: Look, dxPx: number, dyPx: number, viewportLongSidePx: number): Look {
  const degPerPx = look.fovDeg / viewportLongSidePx;
  return {
    ...look,
    headingDeg: normalizeAngle(look.headingDeg - dxPx * degPerPx),
    pitchDeg: clamp(look.pitchDeg + dyPx * degPerPx, -PITCH_LIMIT_DEG, PITCH_LIMIT_DEG),
  };
}

/** `factor` > 1 zooms in (a pinch opening, a wheel turned forward). */
export function zoomLook(look: Look, factor: number): Look {
  return { ...look, fovDeg: clamp(look.fovDeg / factor, FOV_MIN_DEG, FOV_MAX_DEG) };
}

/** Arrow keys turn and tilt by 5°, + and − zoom; null for any other key. */
export function keyLook(look: Look, key: string): Look | null {
  switch (key) {
    case 'ArrowLeft':
      return { ...look, headingDeg: normalizeAngle(look.headingDeg - KEY_STEP_DEG) };
    case 'ArrowRight':
      return { ...look, headingDeg: normalizeAngle(look.headingDeg + KEY_STEP_DEG) };
    case 'ArrowUp':
      return { ...look, pitchDeg: Math.min(PITCH_LIMIT_DEG, look.pitchDeg + KEY_STEP_DEG) };
    case 'ArrowDown':
      return { ...look, pitchDeg: Math.max(-PITCH_LIMIT_DEG, look.pitchDeg - KEY_STEP_DEG) };
    case '+':
    case '=':
      return zoomLook(look, KEY_ZOOM);
    case '-':
      return zoomLook(look, 1 / KEY_ZOOM);
    default:
      return null;
  }
}
