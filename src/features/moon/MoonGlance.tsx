import { directionWord, heightWords, phaseLabel } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import styles from './MoonGlance.module.css';
import { MoonPhaseDisk } from './MoonPhaseDisk';

/** The Moon at a glance, for the card: where to look and its phase, in words. The details have the numbers. */
export function MoonGlance() {
  const { position, illumination } = useMoonSky();
  const height = heightWords(position.altitudeDeg);
  const up = position.altitudeDeg > 0;
  return (
    <div className={styles.glance}>
      <span className={styles.disk}>
        <MoonPhaseDisk />
      </span>
      <div className={styles.text} data-testid="moon-glance">
        <p className={styles.where}>
          {up ? `In the ${directionWord(position.azimuthDeg)}` : height}
        </p>
        {up ? <p>{height}</p> : null}
        <p className={styles.phase}>{phaseLabel(illumination.phaseName)}</p>
      </div>
    </div>
  );
}
