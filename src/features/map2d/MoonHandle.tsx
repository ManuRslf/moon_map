import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import { timeAtAzimuth } from '../../core/astro/azimuthTime';
import { turnBetween } from '../../core/geo/angles';
import { geodesicInverse } from '../../core/geo/geodesic';
import type { GeoPoint } from '../../core/types';
import { directionWord, formatClock, formatPillTime, formatShortDate } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { cachedTrackAround } from '../shared/moonTrack';
import { MapMarker } from './MapMarker';
import styles from './MoonHandle.module.css';

const MINUTE_MS = 60_000;
/** Minutes each key moves time by. */
const KEYS: Partial<Record<string, number>> = {
  ArrowRight: 10,
  ArrowUp: 10,
  ArrowLeft: -10,
  ArrowDown: -10,
  PageUp: 60,
  PageDown: -60,
};
/** Closer to the place than this the pointer gives no steady direction, px. */
const DEAD_ZONE = 16;

/** Half the handle and the gap to its label (MoonHandle.module.css), px. */
const LABEL_OFFSET = 32 + 10;
/** Kept free beside the label: the screen's edge on the left, the map's buttons on the right. */
const LABEL_LEFT = 8;
const LABEL_RIGHT = 60;

/** Keeps the label on the map: slid sideways near its edges, below the Moon near its top. */
function placeLabel(map: MapLibreMap, at: GeoPoint, label: HTMLElement) {
  const { x, y } = map.project([at.longitude, at.latitude]);
  const half = label.offsetWidth / 2;
  const right = map.getCanvas().clientWidth - LABEL_RIGHT - half;
  const centre = Math.max(LABEL_LEFT + half, Math.min(right, x));
  const below = y - LABEL_OFFSET - label.offsetHeight < (map.getPadding().top ?? 0);
  label.style.setProperty('--shift', `${centre - x}px`);
  label.toggleAttribute('data-below', below);
}

/**
 * Moves time to when the Moon lies from the observer towards `at`. Where it never does, time stays
 * until the pointer is back in a direction the Moon takes. `from` is the direction the pointer had
 * before (the Moon's own when a drag starts); returns the one it has now.
 */
function pointMoonAt(map: MapLibreMap, at: GeoPoint, from: number): number {
  const { observer, instant, refraction, setInstant } = useAppStore.getState();
  const centre = map.project([observer.longitude, observer.latitude]);
  if (centre.dist(map.project([at.longitude, at.latitude])) < DEAD_ZONE) return from;
  const { azimuthDeg } = geodesicInverse(observer, at);
  const track = cachedTrackAround(observer, instant, refraction);
  const time = timeAtAzimuth(track, azimuthDeg, instant, turnBetween(from, azimuthDeg));
  if (time && time.getTime() !== instant.getTime()) setInstant(time);
  return azimuthDeg;
}

/**
 * The Moon on the map as a handle: dragged round the place, it moves time to when the Moon is in
 * that direction, round and round for day after day. It keeps its distance from the place: only
 * the direction means something. A slider for the keyboard and screen readers.
 */
export function MoonHandle({
  map,
  at,
  children,
}: {
  map: MapLibreMap;
  at: GeoPoint;
  children: ReactNode;
}) {
  const handle = useRef<HTMLDivElement>(null);
  const instant = useAppStore((s) => s.instant);
  const { timeZone, position } = useMoonSky();
  const { altitudeDeg, azimuthDeg } = position;
  /** The pointer's direction during a drag. */
  const pointer = useRef<number | null>(null);
  // The hint has done its job once time has moved.
  const [startedAt] = useState(instant);
  const { weekday, moment } = formatPillTime(instant, timeZone);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const minutes = KEYS[event.key];
    if (minutes === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    // On the element itself: the map around it would also pan, before React hears of the key.
    event.preventDefault();
    event.stopPropagation();
    useAppStore.getState().setInstant(new Date(instant.getTime() + minutes * MINUTE_MS));
  });
  useEffect(() => {
    const element = handle.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    const listener = (event: KeyboardEvent) => onKey(event);
    element.addEventListener('keydown', listener);
    return () => {
      element.removeEventListener('keydown', listener);
    };
  }, []);

  const label = useRef<HTMLParagraphElement>(null);
  // Not a layout effect: the marker joins the page in its own effect, and has no size before.
  useEffect(() => {
    if (label.current) placeLabel(map, at, label.current);
  }, [map, at, instant]);

  const side = altitudeDeg > 0 ? 'above' : 'below';
  return (
    <MapMarker
      map={map}
      at={at}
      className={styles.marker}
      onDrag={(to) => {
        pointer.current = pointMoonAt(map, to, pointer.current ?? azimuthDeg);
      }}
      onDragEnd={() => {
        pointer.current = null;
      }}
    >
      <div
        ref={handle}
        className={styles.handle}
        role="slider"
        tabIndex={0}
        aria-label="Moon’s direction"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(azimuthDeg)}
        aria-valuetext={
          `${formatShortDate(instant, timeZone)}, ${formatClock(instant, timeZone)}. ` +
          `Moon ${Math.abs(altitudeDeg).toFixed(1)}° ${side} the horizon, in the ${directionWord(azimuthDeg)}`
        }
      >
        {children}
      </div>
      <p ref={label} className={styles.time}>
        {weekday} {moment}
        {instant === startedAt ? (
          <span className={styles.hint}>Drag the Moon to change the time</span>
        ) : null}
      </p>
    </MapMarker>
  );
}
