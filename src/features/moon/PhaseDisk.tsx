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
 * Lit shape of the Moon from the illuminated fraction k: a semicircle on the lit side closed by
 * the terminator, an ellipse with half-width |1 − 2k|·R. Orientation is schematic (lit limb
 * left or right), not the exact position angle of the bright limb.
 */
export function PhaseDisk({ illuminatedFraction: k, waxing, southernHemisphere, label }: Props) {
  const rx = (Math.abs(1 - 2 * k) * R).toFixed(2);
  const sweep = k > 0.5 ? 1 : 0;
  const litOnRight = waxing !== southernHemisphere;
  return (
    <svg className={styles.disk} viewBox="-52 -52 104 104" role="img" aria-label={label}>
      <circle r={R} className={styles.dark} />
      <path
        d={`M 0 ${-R} A ${R} ${R} 0 0 1 0 ${R} A ${rx} ${R} 0 0 ${sweep} 0 ${-R} Z`}
        className={styles.lit}
        transform={litOnRight ? undefined : 'scale(-1 1)'}
      />
      <circle r={R} className={styles.rim} />
    </svg>
  );
}
