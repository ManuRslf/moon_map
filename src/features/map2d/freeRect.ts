import type { Map as MapLibreMap } from 'maplibre-gl';
import { safeInsets } from '../shared/safeArea';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The map's credits (MapCredits), at the bottom of its free part. */
export const creditsElement = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-map-credits]');

/** The map that the panels, the credits and the phone's own edges leave free (canvas pixels). */
export function freeRect(map: MapLibreMap): Rect {
  const canvas = map.getCanvas();
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const credits = creditsElement()?.getBoundingClientRect();
  const creditsTop =
    credits && credits.height > 0 ? credits.top - canvas.getBoundingClientRect().top : Infinity;
  const safe = safeInsets();
  return {
    left: Math.max(left, safe.left),
    top: Math.max(top, safe.top),
    right: canvas.clientWidth - Math.max(right, safe.right),
    bottom: Math.min(canvas.clientHeight - Math.max(bottom, safe.bottom), creditsTop),
  };
}
