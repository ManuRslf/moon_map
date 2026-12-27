import styles from './HiddenMoon.module.css';

/** The Moon below the horizon: a dotted outline. Its phase is for a Moon one can see. */
export function HiddenMoon({ label }: { label: string }) {
  return (
    <svg className={styles.moon} viewBox="-52 -52 104 104" role="img" aria-label={label}>
      <circle r={46} />
    </svg>
  );
}
