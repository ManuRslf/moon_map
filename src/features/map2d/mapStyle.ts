import type { AddLayerObject } from 'maplibre-gl';
import type { DirectionKind } from './directions';

/** OpenFreeMap's keyless vector style; `dark` matches the app's twilight palette. */
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
export const DEFAULT_ZOOM = 12;
/** Shown when the map can't start or its code can't load; the rest of the app keeps working. */
export const MAP_UNAVAILABLE = "The map couldn't be loaded. Everything else works.";
export const DIRECTIONS_SOURCE = 'directions';

/** Line colours, shared with the legend (MapLibre paint needs literal colours, not CSS vars). */
export const DIRECTION_COLORS: Record<DirectionKind, string> = {
  moon: '#ece6d3',
  rise: '#8fb8de',
  set: '#e0a5b4',
};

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

/** Casing under every line for contrast with map labels, then the lines by kind and state. */
export const DIRECTION_LAYERS: AddLayerObject[] = [
  {
    id: 'directions-casing',
    type: 'line',
    source: DIRECTIONS_SOURCE,
    layout: round,
    paint: {
      'line-color': '#0b0f1e',
      'line-opacity': 0.75,
      'line-width': ['case', ['==', ['get', 'kind'], 'moon'], 7, 4.5],
    },
  },
  {
    id: 'directions-events',
    type: 'line',
    source: DIRECTIONS_SOURCE,
    filter: ['!=', ['get', 'kind'], 'moon'],
    layout: round,
    paint: {
      'line-color': ['match', ['get', 'kind'], 'rise', DIRECTION_COLORS.rise, DIRECTION_COLORS.set],
      'line-width': 2,
    },
  },
  {
    id: 'directions-moon-above',
    type: 'line',
    source: DIRECTIONS_SOURCE,
    filter: ['all', ['==', ['get', 'kind'], 'moon'], ['==', ['get', 'aboveHorizon'], true]],
    layout: round,
    paint: { 'line-color': DIRECTION_COLORS.moon, 'line-width': 3.5 },
  },
  {
    id: 'directions-moon-below',
    type: 'line',
    source: DIRECTIONS_SOURCE,
    filter: ['all', ['==', ['get', 'kind'], 'moon'], ['==', ['get', 'aboveHorizon'], false]],
    layout: { 'line-join': 'round' },
    paint: { 'line-color': DIRECTION_COLORS.moon, 'line-width': 3, 'line-dasharray': [2, 2] },
  },
];
