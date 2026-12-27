import type { Map as MapLibreMap } from 'maplibre-gl';
import { useAppStore } from '../../app/store';
import { turnBetween } from '../../core/geo/angles';
import { onMercatorMap } from '../../core/geo/mercator';
import { createMapTurn } from './mapTurn';

/** The map closes two thirds of what is left to turn in this time, ms: smooth, without lagging. */
const CATCH_UP_MS = 100;
/** This close to where the phone points, the map has arrived, degrees. */
const ARRIVED_DEG = 0.1;
/** Longer than anyone turns in one go: a turn ends when it arrives. */
const LONGEST_TURN_MS = 3_600_000;

/** The maps that turn with the phone at this very moment. */
const turning = new WeakSet<MapLibreMap>();

/** Whether the map moves only because the phone does: what else wants to move it need not wait. */
export const turnsWithPhone = (map: MapLibreMap): boolean => turning.has(map);

/** The place, as the point the map turns around; nothing while it is out of view. */
function aroundPlace(map: MapLibreMap): { around?: [number, number] } {
  const { latitude, longitude } = onMercatorMap(useAppStore.getState().observer);
  const { x, y } = map.project([longitude, latitude]);
  const { clientWidth, clientHeight } = map.getCanvas();
  const inView = x >= 0 && y >= 0 && x <= clientWidth && y <= clientHeight;
  return inView ? { around: [longitude, latitude] } : {};
}

/**
 * While the compass is on, the map turns with the phone, so that ahead is up on the screen; north is
 * up again after. Returns how to stop.
 */
export function followCompass(map: MapLibreMap): () => void {
  const fingers = new Set<number>();
  /** Where the running turn with the phone goes; it changes on the way. */
  let goal = 0;

  /**
   * Turns with the phone until the map has caught up. One movement, however often its goal changes:
   * its easing is where the map has got to by now, as a share of a quarter turn.
   */
  function follow(): void {
    const from = map.getBearing();
    let at = from;
    let before = performance.now();
    turning.add(map);
    map.easeTo({
      ...aroundPlace(map),
      bearing: from + 90,
      duration: LONGEST_TURN_MS,
      easing: () => {
        const now = performance.now();
        at += turnBetween(at, goal) * (1 - Math.exp((before - now) / CATCH_UP_MS));
        before = now;
        return (at - from) / 90;
      },
      // It answers the phone's own movement, so it is no motion to spare anyone.
      essential: true,
    });
  }

  const turn = createMapTurn({
    heading: () => {
      const { compass } = useAppStore.getState();
      return compass.status === 'on' ? compass.reading.headingDeg : null;
    },
    bearing: () => map.getBearing(),
    moving: () => map.isMoving(),
    held: () => fingers.size > 0,
    turnTo: (bearing, kind) => {
      if (kind === 'follow') {
        goal = bearing;
        if (!turning.has(map)) follow();
      } else if (kind === 'start') {
        // The place comes to the middle: what one points at is seen from there.
        const { latitude, longitude } = onMercatorMap(useAppStore.getState().observer);
        map.easeTo({ center: [longitude, latitude], bearing });
      } else {
        map.easeTo({ ...aroundPlace(map), bearing });
      }
    },
  });

  const unsubscribe = useAppStore.subscribe((state, before) => {
    if (state.compass !== before.compass) turn.update();
  });
  const turned = () => {
    if (turning.has(map) && Math.abs(turnBetween(map.getBearing(), goal)) < ARRIVED_DEG) map.stop();
  };
  const rested = () => {
    turning.delete(map);
    useAppStore.getState().setMapBearing(map.getBearing());
    turn.rested();
  };
  map.on('rotate', turned);
  map.on('moveend', rested);
  const onMap = map.getCanvasContainer();
  const press = (event: PointerEvent) => {
    fingers.add(event.pointerId);
    // The map holds still under the finger.
    if (turning.has(map)) map.stop();
  };
  const lift = (event: PointerEvent) => {
    if (fingers.delete(event.pointerId)) turn.update();
  };
  onMap.addEventListener('pointerdown', press);
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  return () => {
    unsubscribe();
    map.off('rotate', turned);
    map.off('moveend', rested);
    onMap.removeEventListener('pointerdown', press);
    window.removeEventListener('pointerup', lift);
    window.removeEventListener('pointercancel', lift);
  };
}
