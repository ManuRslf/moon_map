import type { Map as MapLibreMap } from 'maplibre-gl';
import type { GeoPoint } from '../../core/types';

/** Kept free beside a label: a margin on the left, the map's buttons on the right, px. */
const LEFT = 8;
const RIGHT = 60;

/**
 * Keeps a label centred on `at` in the width the cards leave free: sets `--shift`, how far its style
 * slides it sideways.
 */
export function slideLabel(map: MapLibreMap, at: GeoPoint, label: HTMLElement): void {
  const { x } = map.project([at.longitude, at.latitude]);
  const half = label.offsetWidth / 2;
  const right = map.getCanvas().clientWidth - RIGHT - half;
  const left = (map.getPadding().left ?? 0) + LEFT + half;
  const centre = Math.max(left, Math.min(right, x));
  label.style.setProperty('--shift', `${centre - x}px`);
}
