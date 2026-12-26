import type { AddLayerObject } from 'maplibre-gl';
import type { DirectionKind } from './directions';

/** OpenFreeMap's keyless vector style; `dark` matches the app's twilight palette. */
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
export const DEFAULT_ZOOM = 12;
/** Shown when the map can't start or its code can't load; the rest of the app keeps working. */
export const MAP_UNAVAILABLE = "The map couldn't be loaded. Everything else works.";
/** The next moonrise and moonset. The Moon's own line is drawn by the page (MoonLine). */
export const DIRECTIONS_SOURCE = 'directions';

/** Line colours, shared with the legend (MapLibre paint needs literal colours, not CSS vars). */
export const DIRECTION_COLORS: Record<DirectionKind, string> = {
  moon: '#ece6d3',
  rise: '#8fb8de',
  set: '#e0a5b4',
};

/** A source's data before there is any. */
export const NOTHING = { type: 'FeatureCollection', features: [] } as const;

/** Where the phone points: a soft wedge, in the Moon's colour while it covers the Moon. */
export const BEAM_SOURCE = 'compass-beam';
export const BEAM_LAYER: AddLayerObject = {
  id: 'compass-beam',
  type: 'fill',
  source: BEAM_SOURCE,
  paint: {
    'fill-color': ['case', ['get', 'facing'], '#ece6d3', '#9fb3d1'],
    'fill-opacity': ['case', ['get', 'facing'], 0.4, 0.24],
  },
};

// Expressions are written inline in each layer so they type-check as MapLibre expressions.
const round = { 'line-cap': 'round', 'line-join': 'round' } as const;

/** Under everything the app draws on the map but the clouds: heat and beam go below this one. */
export const FIRST_LINE_LAYER = 'directions-casing';

/** Casing under every line for contrast with the map's own roads and names, then the lines. */
export const DIRECTION_LAYERS: AddLayerObject[] = [
  {
    id: FIRST_LINE_LAYER,
    type: 'line',
    source: DIRECTIONS_SOURCE,
    layout: round,
    paint: { 'line-color': '#0b0f1e', 'line-opacity': 0.75, 'line-width': 4.5 },
  },
  {
    id: 'directions-events',
    type: 'line',
    source: DIRECTIONS_SOURCE,
    layout: round,
    paint: {
      'line-color': ['match', ['get', 'kind'], 'rise', DIRECTION_COLORS.rise, DIRECTION_COLORS.set],
      'line-width': 2,
    },
  },
];
