import { formatAltitude, formatBearing, formatPercent, phaseLabel } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import styles from './MoonGlance.module.css';
import { MoonPhaseDisk } from './MoonPhaseDisk';

/** The Moon at a glance, for the card: its phase, where it is, how lit. */
export function MoonGlance() {
  const { position, illumination } = useMoonSky();
  const phase = phaseLabel(illumination.phaseName);
  const lit = formatPercent(illumination.illuminatedFraction);
  return (
    <div className={styles.glance} data-testid="moon-glance">
      <span className={styles.disk}>
        <MoonPhaseDisk />
      </span>
      <p className={styles.text}>
        <span className={styles.position}>
          <span className="visually-hidden">Altitude </span>
          {formatAltitude(position.altitudeDeg)}
          <span aria-hidden="true"> · </span>
          <span className="visually-hidden">, azimuth </span>
          {formatBearing(position.azimuthDeg)}
        </span>
        <span className={styles.lit}>{`${lit} lit, ${phase.toLowerCase()}`}</span>
      </p>
    </div>
  );
}
