import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useAppStore } from '../../app/store';
import type { DaySummit } from '../../core/alps/types';
import { formatClock, formatElevation } from '../shared/format';
import { IconPointer } from '../shared/icons';
import { useTimeZone } from '../shared/useTimeZone';
import styles from './AlpsArrow.module.css';
import { creditsElement, freeRect, type Rect } from './freeRect';
import { besidePlace, edgeArrow, keepClear, type EdgeArrow, type Obstacle } from './edgeArrow';

/** How far in from the free map's edge the arrow sits. */
const INSET = 12;
/** Room above and below the observer and the summit when the map frames them (the name's height). */
const FRAME_MARGIN = 72;
/** Room to their sides: the summit's name is centred on it, up to about 240 px wide. */
const FRAME_SIDE_MARGIN = 120;
/** Map left between the margins, at the least. */
const FRAME_MIN = 64;

interface Placed extends EdgeArrow {
  summit: DaySummit;
  rect: Rect;
}

const GAP = 8;
const clamp = (value: number, low: number, high: number) =>
  high < low ? low : Math.min(high, Math.max(low, value));

/**
 * The arrow's top-left: its outer end at the arrow point, then kept inside the free map whatever
 * its measured size (a narrow phone, a long name).
 */
function arrowAt({ x, y, side, rect }: Placed, width: number, height: number) {
  let cx = x;
  let cy = y;
  if (side === 'left') cx += width / 2;
  else if (side === 'right') cx -= width / 2;
  else if (side === 'top') cy += height / 2;
  else cy -= height / 2;
  cx = clamp(cx, rect.left + width / 2 + GAP, rect.right - width / 2 - GAP);
  cy = clamp(cy, rect.top + height / 2 + GAP, rect.bottom - height / 2 - GAP);
  return { left: cx - width / 2, top: cy - height / 2 };
}

/**
 * What stands over the free map without narrowing it, marked by `data-arrow-moves`: the verdict
 * (the arrow goes below it) and the map's buttons (it stays left of them). In canvas pixels.
 */
function obstacles(map: MapLibreMap): Obstacle[] {
  const origin = map.getCanvas().getBoundingClientRect();
  return (['down', 'left'] as const).flatMap((move) =>
    Array.from(document.querySelectorAll(`[data-arrow-moves="${move}"]`), (element) => {
      const box = element.getBoundingClientRect();
      return {
        left: box.left - origin.left,
        top: box.top - origin.top,
        right: box.right - origin.left,
        bottom: box.bottom - origin.top,
        move,
      };
    }),
  );
}

/** The first of `targets` out of view, and where its arrow goes; null when all are in view. */
function place(map: MapLibreMap, targets: readonly DaySummit[]): Placed | null {
  const rect = freeRect(map);
  for (const summit of targets) {
    const at = map.project([summit.longitude, summit.latitude]);
    const arrow = edgeArrow(at, rect, INSET);
    if (arrow) return { ...arrow, summit, rect };
  }
  return null;
}

/**
 * Points from the edge of the free map at a summit out of view (the one the Moon is around now,
 * else the day's best). On screen only a thin arrow, the summit's name and the time, like a label of the
 * map; the height and the doubts are in its accessible name. A tap moves time to the alignment and
 * frames the observer and the summit.
 */
export function AlpsArrow({
  map,
  targets,
  onPlaced,
}: {
  map: MapLibreMap;
  targets: readonly DaySummit[];
  /** It has moved on a map at rest, or gone: labels keep clear of it. */
  onPlaced: () => void;
}) {
  const [placed, setPlaced] = useState<Placed | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const units = useAppStore((s) => s.units);
  const timeZone = useTimeZone();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setPlaced(place(map, targets));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    map.on('move', schedule);
    map.on('resize', schedule);
    // The credits grow and shrink on their own (their "i" button): keep clear of them.
    const credits = new ResizeObserver(schedule);
    const element = creditsElement();
    if (element) credits.observe(element);
    return () => {
      map.off('move', schedule);
      map.off('resize', schedule);
      credits.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [map, targets]);

  // Measured before paint, so the arrow never shows outside the map.
  const moved = useEffectEvent(onPlaced);
  useLayoutEffect(() => {
    const element = button.current;
    if (!element || !placed) {
      moved();
      return;
    }
    element.style.display = '';
    const { offsetWidth: width, offsetHeight: height } = element;
    const size = { width, height };
    const clear = keepClear({ ...arrowAt(placed, width, height), ...size }, obstacles(map));
    const { latitude, longitude } = useAppStore.getState().observer;
    const at = map.project([longitude, latitude]);
    const spot = besidePlace({ ...clear, ...size }, at, placed.rect);
    if (spot) {
      element.style.left = `${String(spot.left)}px`;
      element.style.top = `${String(spot.top)}px`;
    } else {
      // No room for it and the Moon: the Moon matters more.
      element.style.display = 'none';
    }
    if (!map.isMoving()) moved();
  }, [map, placed]);

  if (!placed) return null;
  const { summit, angleDeg } = placed;
  // To the minute, like every instant the app sets: the label and the jump agree.
  const linesUpAt = new Date(Math.round(summit.approach.time.getTime() / 60_000) * 60_000);
  const clock = formatClock(linesUpAt, timeZone);
  // "Mont Blanc / Monte Bianco": one language is enough at the edge of the map.
  const [shortName] = summit.name.split(' / ');
  const label =
    `${summit.name}, ${formatElevation(summit.heightM, units)}, lines up at ${clock}` +
    (summit.visibility === 'borderline' ? ', may be hidden' : '');

  const frameIt = () => {
    const { observer, jumpTo } = useAppStore.getState();
    jumpTo(linesUpAt);
    // Frame them in the free map. MapLibre adds this padding to the map's own (the panels): pass
    // what the credit line covers beyond it, plus margins kept to what fits.
    const rect = freeRect(map);
    const creditsM = map.getCanvas().clientHeight - (map.getPadding().bottom ?? 0) - rect.bottom;
    const margin = (wanted: number, free: number) =>
      Math.max(0, Math.min(wanted, (free - FRAME_MIN) / 2));
    const y = margin(FRAME_MARGIN, rect.bottom - rect.top);
    const x = margin(FRAME_SIDE_MARGIN, rect.right - rect.left);
    map.fitBounds(
      [
        [
          Math.min(observer.longitude, summit.longitude),
          Math.min(observer.latitude, summit.latitude),
        ],
        [
          Math.max(observer.longitude, summit.longitude),
          Math.max(observer.latitude, summit.latitude),
        ],
      ],
      {
        padding: { top: y, bottom: creditsM + y, left: x, right: x },
        bearing: map.getBearing(),
      },
    );
  };

  return (
    <button
      type="button"
      ref={button}
      className={styles.arrow}
      data-map-arrow=""
      data-points={angleDeg < 180 ? 'right' : 'left'}
      aria-label={label}
      title={label}
      onClick={frameIt}
    >
      <span className={styles.icon} style={{ transform: `rotate(${String(angleDeg)}deg)` }}>
        <IconPointer />
      </span>
      <span className={styles.name}>{shortName}</span>
      <span className={styles.time}>{clock}</span>
    </button>
  );
}
