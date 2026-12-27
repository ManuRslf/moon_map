import type { MapView } from '../../core/weather/lattice';
import { WORLD_PX } from './flatProjection';
import type { Point, Size } from './labelLayout';

/** Finer than any cloud, coarser than what a turn of the map adds by rounding (Mercator, 0–1). */
const GRAIN = 1e-8;

/**
 * What a turning map can bring into view: the square around its middle that holds the whole screen
 * at any angle, `side` px wide. The same all the way round, so its clouds are loaded once.
 */
export function allRoundView(
  centre: Point,
  middle: Point,
  { width, height }: Size,
  zoom: number,
): { view: MapView; side: number } {
  const farthest = Math.hypot(
    Math.max(middle.x, width - middle.x),
    Math.max(middle.y, height - middle.y),
  );
  const side = Math.ceil(2 * farthest);
  const reach = side / 2 / (WORLD_PX * 2 ** zoom);
  const grain = (value: number) => Math.round(value / GRAIN) * GRAIN;
  return {
    view: {
      west: grain(centre.x - reach),
      east: grain(centre.x + reach),
      north: Math.max(0, grain(centre.y - reach)),
      south: Math.min(1, grain(centre.y + reach)),
      zoom,
    },
    side,
  };
}
