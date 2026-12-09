import type { MoonEvent } from '../../core/astro/moonEvents';
import styles from './SkyDial.module.css';

/** Horizon radius in SVG units; the zenith is the centre. */
const R = 40;
const BELOW_RING = R + 8;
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

interface Props {
  altitudeDeg: number;
  azimuthDeg: number;
  events: readonly MoonEvent[];
}

/**
 * The sky seen from above: zenith in the middle, the horizon as the rim, rings at 30° and 60°.
 * The Moon is a dot inside the rim when up, on the dashed outer ring when down; ticks mark the
 * day's moonrise (blue) and moonset (rose). Decorative: the same facts are in the card's text.
 */
export function SkyDial({ altitudeDeg, azimuthDeg, events }: Props) {
  const above = altitudeDeg > 0;
  const moon = at(azimuthDeg, above ? (R * (90 - altitudeDeg)) / 90 : BELOW_RING);
  return (
    <svg className={styles.dial} viewBox="-60 -60 120 120" aria-hidden="true">
      <circle r={R} className={styles.sky} />
      <circle r={(R * 2) / 3} className={styles.ring} />
      <circle r={R / 3} className={styles.ring} />
      <circle r={BELOW_RING} className={styles.below} />
      {CARDINALS.map(([label, az]) => {
        const p = at(az, R - 9);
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
