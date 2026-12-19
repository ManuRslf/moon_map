import type { LayerSpecification } from 'maplibre-gl';
import { fromMercator } from '../../core/geo/mercator';
import type { Region } from '../../core/weather/cloudTexture';
import { ALPS_SOURCE } from './alpsLayer';
import { DIRECTIONS_SOURCE } from './mapStyle';

type Corner = [longitude: number, latitude: number];

/** The picture's corners, clockwise from the north-west. Past 180° rather than wrapped around. */
export function cloudCorners({
  x,
  y,
  step,
  width,
  height,
}: Region): [Corner, Corner, Corner, Corner] {
  const longitude = (at: number) => at * 360 - 180;
  const north = fromMercator({ x: 0, y }).latitude;
  const south = fromMercator({ x: 0, y: y + height * step }).latitude;
  const west = longitude(x);
  const east = longitude(x + width * step);
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
}

/**
 * The layer to put the clouds under: the first after the map's last ground, water or road, which
 * is where its place names start. Our own layers come later, so clouds never cover the Moon's
 * lines or the summits.
 */
export function layerUnderNames(layers: readonly LayerSpecification[]): string | undefined {
  const ours = new Set<string>([DIRECTIONS_SOURCE, ALPS_SOURCE]);
  const isOurs = (layer: LayerSpecification) =>
    'source' in layer && typeof layer.source === 'string' && ours.has(layer.source);
  const ground = new Set(['background', 'fill', 'line', 'fill-extrusion', 'raster', 'hillshade']);
  const last = layers.findLastIndex((layer) => ground.has(layer.type) && !isOurs(layer));
  return layers[last + 1]?.id;
}
