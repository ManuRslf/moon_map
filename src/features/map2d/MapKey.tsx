import { formatBearing } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { directions, type Direction } from './directions';
import styles from './MapKey.module.css';
import { ALPS_GLOW_COLOR, ALPS_HEAT_RAMP } from './alpsLayer';
import { DIRECTION_COLORS } from './mapStyle';
import { useAlpsNow } from './useAlpsNow';

function Swatch({ kind, aboveHorizon }: Pick<Direction, 'kind' | 'aboveHorizon'>) {
  const moon = kind === 'moon';
  const dashed = moon && !aboveHorizon;
  return (
    <svg className={styles.swatch} viewBox="0 0 28 10" aria-hidden="true">
      <line
        x1="3"
        y1="5"
        x2="25"
        y2="5"
        stroke={DIRECTION_COLORS[kind]}
        strokeWidth={moon ? 3 : 2}
        strokeLinecap={dashed ? 'butt' : 'round'}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
    </svg>
  );
}

function HeatSwatch() {
  return (
    <svg className={styles.swatch} viewBox="0 0 28 10" aria-hidden="true">
      <defs>
        <linearGradient id="alps-heat-swatch">
          {ALPS_HEAT_RAMP.map((color, k) => (
            <stop key={color} offset={k / (ALPS_HEAT_RAMP.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="26" height="8" rx="4" fill="url(#alps-heat-swatch)" />
    </svg>
  );
}

function GlowSwatch() {
  return (
    <svg className={styles.swatch} viewBox="0 0 28 10" aria-hidden="true">
      <circle cx="14" cy="5" r="4.5" fill={ALPS_GLOW_COLOR} />
    </svg>
  );
}

/** The Alps alignments' lines in the key: what the heat and the glow mean, or why there are none. */
function AlpsKey() {
  const { status, summits, around } = useAlpsNow();
  const [now] = around;
  if (status === 'computing') return <li className={styles.none}>Finding summits…</li>;
  if (status !== 'ready') return null;
  if (summits.length === 0) return <li className={styles.none}>No summit lines up today</li>;
  return (
    <>
      <li>
        <HeatSwatch />
        Summits near the Moon’s path today
      </li>
      {now ? (
        <li>
          <GlowSwatch />
          Moon by {now.name} now
        </li>
      ) : null}
    </>
  );
}

/** The key ("Moonset 08:26") and the rest of the sentence (", 314.4° NW"). */
function describe({ kind, aboveHorizon, azimuthDeg, label }: Direction): [string, string] {
  const bearing = formatBearing(azimuthDeg);
  if (kind !== 'moon') return [label, `, ${bearing}`];
  return aboveHorizon
    ? ['Moon now', `, ${bearing}, above the horizon`]
    : ['Moon now', `, ${bearing}, below the horizon (dashed line)`];
}

/**
 * What the map's lines mean, with the event times. On screen only the key (the Moon details have
 * the numbers); screen readers get every direction in full, for anyone not using the map. Placed
 * by the app (in the Moon card).
 */
export function MapKey() {
  const list = directions(useMoonSky());
  return (
    <ul className={styles.key} aria-label="Map legend">
      {list.map((direction) => {
        const [key, rest] = describe(direction);
        return (
          <li key={direction.label}>
            <Swatch kind={direction.kind} aboveHorizon={direction.aboveHorizon} />
            {key}
            <span className="visually-hidden">{rest}</span>
          </li>
        );
      })}
      {list.length === 1 ? <li className={styles.none}>No moonrise or moonset that day.</li> : null}
      <AlpsKey />
    </ul>
  );
}
