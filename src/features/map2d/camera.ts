import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { selectMapPadding, useAppStore } from '../../app/store';
import { onMercatorMap } from '../../core/geo/mercator';
import { flightMs } from './flight';
import { freeRect } from './freeRect';
import { turnsWithPhone } from './followCompass';
import { losesPlace } from './losesPlace';

/** Room the Moon needs around the place to be dragged round it, px. */
const HANDLE_ROOM = 120;
/** How long the map takes to make way for a card, ms: as long as the card grows (--grow-ms). */
const MAKE_WAY_MS = 340;

/**
 * Makes room to drag the Moon: the place in the middle of the free map, unless it already has room
 * on every side.
 */
export function showWhole(map: MapLibreMap): void {
  const state = useAppStore.getState();
  const { latitude, longitude } = state.observer;
  const { x, y } = map.project([longitude, latitude]);
  const { left, top, right, bottom } = freeRect(map);
  const room = Math.min(x - left, right - x, y - top, bottom - y);
  if (room < HANDLE_ROOM) {
    map.easeTo({ center: [longitude, latitude], padding: selectMapPadding(state) });
  }
}

/** Makes way for the cards and panels, taking the place along if they would hide it. */
function makeWay(map: MapLibreMap): void {
  const state = useAppStore.getState();
  const { latitude, longitude } = state.observer;
  const { clientWidth: width, clientHeight: height } = map.getCanvas();
  const { top = 0, left = 0, bottom = 0, right = 0 } = map.getPadding();
  const padding = selectMapPadding(state);
  const at = map.project([longitude, latitude]);
  const recentre = losesPlace(at, { width, height }, { top, left, bottom, right }, padding);
  map.easeTo({
    padding,
    duration: MAKE_WAY_MS,
    ...(recentre && { center: [longitude, latitude] }),
  });
}

/** Keeps the map's camera on what matters, in the part of it the cards and panels leave free. */
export function useCamera(map: MapLibreMap): void {
  // Cards and panels cover parts of the map: pad the camera so the centre (the observer after a
  // recentre) stays in the visible part. Covers report one at a time (a card hides as a panel
  // shows, each in its own callback), so the padding settles on the next frame, once all have:
  // never an in-between padding to ease towards and back. A camera animation interrupts any
  // running one, so while the map moves (a recentre flight, a drag) the new padding waits for it
  // to end; not for a turn with the phone, which may never end and picks up again by itself.
  // easeTo jumps when reduced motion is requested.
  const padding = useAppStore(useShallow(selectMapPadding));
  useEffect(() => {
    const apply = () => {
      makeWay(map);
    };
    const frame = requestAnimationFrame(() => {
      if (map.isMoving() && !turnsWithPhone(map)) map.once('moveend', apply);
      else apply();
    });
    return () => {
      cancelAnimationFrame(frame);
      map.off('moveend', apply);
    };
  }, [map, padding]);

  // Recentre on every place set by search, the form or a link (even the same place again) — never
  // on the map's own moves or elevation updates. flyTo jumps when reduced motion is requested.
  const externalMoves = useAppStore((s) => s.externalMoves);
  useEffect(() => {
    const s = useAppStore.getState();
    // A pole has no place on the map: to its edge.
    const { latitude, longitude } = onMercatorMap(s.observer);
    const center: [number, number] = [longitude, latitude];
    const near = map.getBounds().contains(center);
    const { clientWidth: width, clientHeight: height } = map.getCanvas();
    const { x, y } = map.project(center);
    const way = Math.hypot(x - width / 2, y - height / 2);
    // The flight carries the current padding: it may have interrupted a padding change.
    map.flyTo({
      center,
      padding: selectMapPadding(s),
      ...(!near && { duration: flightMs(way, Math.max(width, height)) }),
    });
    // Nothing to wait for: in view already (as on arrival), or less motion asked for.
    if (near || !map.isMoving()) return;
    const arrived = () => {
      s.setMapFlying(false);
    };
    s.setMapFlying(true);
    map.once('moveend', arrived);
    return () => {
      map.off('moveend', arrived);
      arrived();
    };
  }, [map, externalMoves]);
}
