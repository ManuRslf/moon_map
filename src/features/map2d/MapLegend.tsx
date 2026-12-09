import { formatBearing } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { directions, type Direction } from './directions';
import styles from './MapLegend.module.css';
import { DIRECTION_COLORS } from './mapStyle';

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

function describe({ kind, aboveHorizon, azimuthDeg, label }: Direction): string {
  const bearing = formatBearing(azimuthDeg);
  if (kind !== 'moon') return `${label}, ${bearing}`;
  return aboveHorizon
    ? `Moon now, ${bearing}, above the horizon`
    : `Moon now, ${bearing}, below the horizon (dashed line)`;
}

/** What the map's lines mean, with the same directions as text for anyone not using the map. */
export function MapLegend() {
  const list = directions(useMoonSky());
  return (
    <ul className={styles.legend} aria-label="Map legend">
      {list.map((direction) => (
        <li key={direction.label}>
          <Swatch kind={direction.kind} aboveHorizon={direction.aboveHorizon} />
          {describe(direction)}
        </li>
      ))}
      {list.length === 1 ? <li className={styles.none}>No moonrise or moonset that day.</li> : null}
    </ul>
  );
}
