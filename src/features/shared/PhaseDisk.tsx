import { litOnRight, litPath } from './moonShape';
import styles from './PhaseDisk.module.css';

interface Props {
  illuminatedFraction: number;
  waxing: boolean;
  /** Observers south of the equator see the lit side mirrored. */
  southernHemisphere: boolean;
  label: string;
}

const R = 48;

/**
 * The Moon as lit now. Orientation is schematic (lit limb left or right), not the exact position
 * angle of the bright limb.
 */
export function PhaseDisk({ illuminatedFraction, waxing, southernHemisphere, label }: Props) {
  return (
    <svg className={styles.disk} viewBox="-52 -52 104 104" role="img" aria-label={label}>
      <circle r={R} className={styles.dark} />
      <path
        d={litPath(illuminatedFraction, R)}
        className={styles.lit}
        transform={litOnRight(waxing, southernHemisphere) ? undefined : 'scale(-1 1)'}
      />
      <circle r={R} className={styles.rim} />
    </svg>
  );
}
