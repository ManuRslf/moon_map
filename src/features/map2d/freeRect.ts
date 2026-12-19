import type { Map as MapLibreMap } from 'maplibre-gl';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The map the panels and the credit line leave free (canvas pixels). The credit line is two
 * lines on a desktop and, until the map first moves, six on a phone.
 */
export function freeRect(map: MapLibreMap): Rect {
  const canvas = map.getCanvas();
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const credits = map.getContainer().querySelector('.maplibregl-ctrl-bottom-right');
  const creditsTop =
    credits instanceof HTMLElement && credits.offsetHeight > 0 ? credits.offsetTop : Infinity;
  return {
    left,
    top,
    right: canvas.clientWidth - right,
    bottom: Math.min(canvas.clientHeight - bottom, creditsTop),
  };
}
