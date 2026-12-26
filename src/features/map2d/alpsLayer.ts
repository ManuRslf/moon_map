import type { AddLayerObject, FilterSpecification, SymbolLayerSpecification } from 'maplibre-gl';
import type { DaySummit } from '../../core/alps/types';
import type { Rect } from './freeRect';
import { boxAround, meets, type Point } from './labelLayout';

export const ALPS_SOURCE = 'alps';
export const ALPS_GLOW_LAYER = 'alps-glow';
export const ALPS_NAMES_LAYER = 'alps-names';

/**
 * The heat ramp: one gold hue, dim to the Moon's own pale colour (validated with the dataviz
 * validator, ordinal, dark mode, on #0f1423: monotone lightness, visible steps, one hue).
 */
export const ALPS_HEAT_RAMP = ['#5a4718', '#8a6d27', '#b8933c', '#dcbd68', '#f3e6b8'] as const;
/** The glow on a summit the Moon is around now. */
export const ALPS_GLOW_COLOR = '#f3e6b8';

interface AlpsProperties {
  /** The summit's id: the glow picks summits by it. */
  id: number;
  /** The summit's name, written on its heat spot. */
  name: string;
  /** Heat: the summit's weight, halved when it may be hidden. */
  weight: number;
}

/** The GeoJSON we emit (declared here: `@types/geojson` isn't resolvable from `src`). */
export interface AlpsFeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: AlpsProperties;
  }[];
}

/** The day's summits as map points. */
export function alpsFeatures(summits: readonly DaySummit[]): AlpsFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: summits.map((s) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] },
      properties: {
        id: s.id,
        name: s.name,
        weight: s.visibility === 'borderline' ? s.weight / 2 : s.weight,
      },
    })),
  };
}

/** The glow's filter: the summits the Moon is around now, by id. */
export function alpsGlowFilter(ids: readonly number[]): FilterSpecification {
  return ['in', ['get', 'id'], ['literal', [...ids]]];
}

/** The names' filter: every summit but these (see AlpsLayer). */
export function alpsNamesFilter(leftOut: readonly number[]): FilterSpecification {
  return ['!', ['in', ['get', 'id'], ['literal', [...leftOut]]]];
}

/** The names' largest size, the room under their point and their widest line (in ems): ALPS_NAMES. */
const NAME_PX = 13;
const NAME_OFFSET_EM = 0.7;
const NAME_WIDEST_EM = 8;
/** An average letter's width and a line's height, in ems. */
const LETTER_EM = 0.55;
const LINE_EM = 1.2;

/**
 * The summits whose names would run under something on the map (canvas pixels). MapLibre knows
 * nothing of the page's buttons, so this is reckoned from where it writes a name first: under its
 * point.
 */
export function namesUnder(
  names: readonly { id: number; name: string; at: Point }[],
  over: readonly Rect[],
): number[] {
  return names
    .filter(({ name, at }) => {
      const width = name.length * LETTER_EM;
      const size = {
        width: Math.min(width, NAME_WIDEST_EM) * NAME_PX,
        height: Math.ceil(width / NAME_WIDEST_EM) * LINE_EM * NAME_PX,
      };
      const middle = { x: at.x, y: at.y + NAME_OFFSET_EM * NAME_PX + size.height / 2 };
      const box = boxAround(middle, size);
      return over.some((other) => meets(box, other));
    })
    .map(({ id }) => id);
}

/**
 * Each heat spot's summit name. Where names would overlap MapLibre keeps the first placed, and
 * lower sort keys go first: the strongest alignment keeps its name. Zooming in shows more.
 * It needs the style's glyphs, so it is added only when the style has them.
 */
export const ALPS_NAMES: SymbolLayerSpecification = {
  id: ALPS_NAMES_LAYER,
  type: 'symbol',
  source: ALPS_SOURCE,
  filter: alpsNamesFilter([]),
  layout: {
    'text-field': ['get', 'name'],
    'text-font': ['Noto Sans Regular'],
    'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 11, NAME_PX],
    'symbol-sort-key': ['-', ['get', 'weight']],
    'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
    'text-radial-offset': NAME_OFFSET_EM,
    'text-max-width': NAME_WIDEST_EM,
  },
  paint: {
    'text-color': ALPS_GLOW_COLOR,
    'text-halo-color': '#0f1423',
    'text-halo-width': 1.5,
  },
};

/** Heat where the Moon lines up with a visible summit today; a glow where it does now. */
export const ALPS_LAYERS: AddLayerObject[] = [
  {
    id: 'alps-heat',
    type: 'heatmap',
    source: ALPS_SOURCE,
    paint: {
      'heatmap-weight': ['get', 'weight'],
      'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 10, 1.4],
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 10, 9, 24, 13, 48],
      'heatmap-color': [
        'interpolate',
        ['linear'],
        ['heatmap-density'],
        0,
        'rgba(90, 71, 24, 0)',
        0.15,
        ALPS_HEAT_RAMP[0],
        0.35,
        ALPS_HEAT_RAMP[1],
        0.55,
        ALPS_HEAT_RAMP[2],
        0.8,
        ALPS_HEAT_RAMP[3],
        1,
        ALPS_HEAT_RAMP[4],
      ],
      'heatmap-opacity': 0.7,
    },
  },
  {
    id: ALPS_GLOW_LAYER,
    type: 'circle',
    source: ALPS_SOURCE,
    filter: alpsGlowFilter([]),
    paint: {
      'circle-color': ALPS_GLOW_COLOR,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 8, 10, 16, 14, 26],
      'circle-blur': 0.9,
      'circle-opacity': 0.9,
    },
  },
];
