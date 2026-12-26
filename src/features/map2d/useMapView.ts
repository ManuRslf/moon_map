import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toMercator } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import { creditsElement, freeRect, type Rect } from './freeRect';
import type { Point } from './labelLayout';
import type { ViewBounds } from './mapData';

/** MapLibre's world is this many pixels wide at zoom 0. */
export const WORLD_PX = 512;

/** The map as it lies on the screen, at rest (canvas pixels). */
export interface MapView {
  zoom: number;
  /** The part of the world the cards and panels leave in view. */
  bounds: ViewBounds;
  /** The part of the screen they leave free… */
  free: Rect;
  /** …and what stands over it: the buttons and their messages, the verdict, the summit arrow. */
  over: readonly Rect[];
  project: (at: GeoPoint) => Point;
}

const OVER = '[data-arrow-moves="left"] > *, [data-arrow-moves="down"], [data-map-arrow]';

function thingsOver(map: MapLibreMap): Rect[] {
  const origin = map.getCanvas().getBoundingClientRect();
  return Array.from(document.querySelectorAll(OVER), (element) => element.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
    .map(({ left, top, right, bottom }) => ({
      left: Math.round(left - origin.left),
      top: Math.round(top - origin.top),
      right: Math.round(right - origin.left),
      bottom: Math.round(bottom - origin.top),
    }));
}

/**
 * From the world to the screen as the map lies now: `map.project` would follow a map that has moved
 * on. Flat and north-up (MoonMap), it is a scale and a shift.
 */
function projection(map: MapLibreMap): MapView['project'] {
  const centre = map.getCenter();
  const at = map.project(centre);
  const from = toMercator({ latitude: centre.lat, longitude: centre.lng });
  const worldPx = WORLD_PX * 2 ** map.getZoom();
  return (point) => {
    const { x, y } = toMercator(point);
    return { x: at.x + (x - from.x) * worldPx, y: at.y + (y - from.y) * worldPx };
  };
}

function look(map: MapLibreMap): MapView {
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const { clientWidth, clientHeight } = map.getCanvas();
  const northWest = map.unproject([left, top]);
  const southEast = map.unproject([clientWidth - right, clientHeight - bottom]);
  return {
    zoom: map.getZoom(),
    bounds: {
      north: northWest.lat,
      west: northWest.lng,
      south: southEast.lat,
      east: southEast.lng,
    },
    free: freeRect(map),
    over: thingsOver(map),
    project: projection(map),
  };
}

/**
 * The map's view, new when the map comes to rest or something over it changes size: never while the
 * time is scrubbed. `again` looks anew.
 */
export function useMapView(map: MapLibreMap): { view: MapView; again: () => void } {
  const [view, setView] = useState(() => look(map));
  const frame = useRef(0);
  const again = useCallback(() => {
    // On the next frame: the arrow settles in the one the map stops in.
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0;
      const next = look(map);
      setView((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    });
  }, [map]);
  useEffect(() => {
    again();
    map.on('moveend', again);
    const sizes = new ResizeObserver(again);
    const credits = creditsElement();
    if (credits) sizes.observe(credits);
    for (const element of document.querySelectorAll('[data-arrow-moves]')) sizes.observe(element);
    return () => {
      map.off('moveend', again);
      sizes.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [map, again]);
  return { view, again };
}
