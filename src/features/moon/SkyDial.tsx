import { useId, useMemo } from 'react';
import type { MoonEvent } from '../../core/astro/moonEvents';
import type { TrackPoint } from '../../core/astro/track';
import styles from './SkyDial.module.css';

/** Horizon radius in SVG units; the zenith is the centre. */
const R = 40;
const BELOW_RING = R + 8;
/** Compass letters ring the dial outside everything else, so nothing is ever drawn under them. */
const LETTER_RADIUS = BELOW_RING + 12;
/** Half the viewBox: room for the letters' line boxes (font 12). */
const HALF = LETTER_RADIUS + 9;
const CARDINALS = [
  ['N', 0],
  ['E', 90],
  ['S', 180],
  ['W', 270],
] as const;

/** SVG point for an azimuth (north up, east right — like the map) at radius r. */
function at(azimuthDeg: number, r: number): { x: number; y: number } {
  const a = (azimuthDeg * Math.PI) / 180;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
}

/** Zenith at the centre, horizon on the rim; below-horizon points fall outside it. */
const radiusOf = (altitudeDeg: number) => (R * (90 - altitudeDeg)) / 90;

/** Polyline points of the path; the horizon clip hides the parts below it. */
function pathPoints(path: readonly TrackPoint[]): string {
  return path
    .map((point) => {
      const { x, y } = at(point.azimuthDeg, radiusOf(point.altitudeDeg));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

interface Props {
  altitudeDeg: number;
  azimuthDeg: number;
  events: readonly MoonEvent[];
  /** The Moon's track over the same local day as `events`. */
  path: readonly TrackPoint[];
}

/**
 * The sky seen from above: zenith in the middle, the horizon as the rim, rings at 30° and 60°.
 * The line is the Moon's path across the sky that day. The Moon is a dot inside the rim when up,
 * on the dashed outer ring when down; ticks mark the day's moonrise (blue) and moonset (rose).
 * Decorative: the same facts are in the card's text.
 */
export function SkyDial({ altitudeDeg, azimuthDeg, events, path }: Props) {
  const clipId = useId();
  const points = useMemo(() => pathPoints(path), [path]);
  const above = altitudeDeg > 0;
  const moon = at(azimuthDeg, above ? radiusOf(altitudeDeg) : BELOW_RING);
  return (
    <svg
      className={styles.dial}
      viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`}
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <circle r={R} />
      </clipPath>
      <circle r={R} className={styles.sky} />
      <circle r={(R * 2) / 3} className={styles.ring} />
      <circle r={R / 3} className={styles.ring} />
      <circle r={BELOW_RING} className={styles.below} />
      <polyline
        points={points}
        clipPath={`url(#${clipId})`}
        className={styles.path}
        data-testid="sky-path"
      />
      {CARDINALS.map(([label, az]) => {
        const p = at(az, LETTER_RADIUS);
        return (
          <text key={label} x={p.x} y={p.y} className={styles.cardinal}>
            {label}
          </text>
        );
      })}
      {events.map((event) => {
        if (event.kind === 'transit') return null;
        const from = at(event.azimuthDeg, R - 3);
        const to = at(event.azimuthDeg, R + 5);
        return (
          <line
            key={`${event.kind}-${event.time.getTime()}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            className={event.kind === 'rise' ? styles.rise : styles.set}
          />
        );
      })}
      <circle cx={moon.x} cy={moon.y} r={5} className={above ? styles.moon : styles.moonDown} />
    </svg>
  );
}
