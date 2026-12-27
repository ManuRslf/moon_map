import { directionWord, heightWords, phaseLabel } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { SoftHeight, SoftSwap } from '../shared/Soft';
import styles from './MoonGlance.module.css';
import { MoonPhaseDisk } from './MoonPhaseDisk';

/** The Moon at a glance, for the card: where to look and its phase, in words. The details have the numbers. */
export function MoonGlance() {
  const { position, illumination } = useMoonSky();
  const height = heightWords(position.altitudeDeg);
  const up = position.altitudeDeg > 0;
  const where = up ? `In the ${directionWord(position.azimuthDeg)}` : height;
  const phase = phaseLabel(illumination.phaseName);
  return (
    <div className={styles.glance}>
      <span className={styles.disk}>
        <MoonPhaseDisk />
      </span>
      <div className={styles.text} data-testid="moon-glance">
        <SoftHeight>
          <SoftSwap id={where}>
            <p className={styles.where}>{where}</p>
          </SoftSwap>
          <SoftSwap id={up ? height : ''}>{up ? <p>{height}</p> : null}</SoftSwap>
          <SoftSwap id={phase}>
            <p className={styles.phase}>{phase}</p>
          </SoftSwap>
        </SoftHeight>
      </div>
    </div>
  );
}
