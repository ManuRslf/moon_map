import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../app/store';
import { useIsCompact } from '../../app/useIsTabletUp';
import { flatProjection } from './flatProjection';
import { creditsElement, freeRect, type Rect } from './freeRect';
import type { ViewBounds } from './mapData';

/** The map as it lies on the screen, at rest (canvas pixels). */
export interface MapView {
  zoom: number;
  /** The direction up on the screen, degrees: 0 unless the map turns with the phone. */
  bearing: number;
  /** The part of the world the cards and panels leave in view. */
  bounds: ViewBounds;
  /** The part of the screen they leave free… */
  free: Rect;
  /** …and what stands over it: the buttons and their messages, the verdict, the summit arrow. */
  over: readonly Rect[];
  /** From the world to the screen; what belongs to a place is found `beside` it. */
  project: ReturnType<typeof flatProjection>;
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

/** As the map lies now: `map.project` would follow a map that has moved on. */
function projection(map: MapLibreMap): MapView['project'] {
  const centre = map.getCenter();
  const { x, y } = map.project(centre);
  return flatProjection(
    { latitude: centre.lat, longitude: centre.lng },
    { x, y },
    map.getZoom(),
    map.getBearing(),
  );
}

function look(map: MapLibreMap): MapView {
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const { clientWidth, clientHeight } = map.getCanvas();
  // All four corners: on a turned map any of them may be the northernmost.
  const corners = [left, clientWidth - right].flatMap((x) =>
    [top, clientHeight - bottom].map((y) => map.unproject([x, y])),
  );
  const latitudes = corners.map(({ lat }) => lat);
  const longitudes = corners.map(({ lng }) => lng);
  return {
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    bounds: {
      north: Math.max(...latitudes),
      west: Math.min(...longitudes),
      south: Math.min(...latitudes),
      east: Math.max(...longitudes),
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
  // With them the verdict's headline comes and goes over the map: looked up anew.
  const showVerdict = useAppStore((s) => s.showVerdict);
  const compact = useIsCompact();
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
  }, [map, again, showVerdict, compact]);
  return { view, again };
}
