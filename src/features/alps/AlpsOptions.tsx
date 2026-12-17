import { useAppStore } from '../../app/store';
import type { Closeness } from '../../core/alps/alignment';
import controls from '../shared/controls.module.css';
import styles from './AlpsOptions.module.css';

/** The Moon's centre in each preview (radius 4, peak at 17,13): touching it, beside it, further off. */
const CHOICES: readonly {
  value: Closeness;
  label: string;
  meaning: string;
  moon: [number, number];
}[] = [
  { value: 'close', label: 'Close', meaning: 'Moon touching the summit', moon: [18.4, 9.2] },
  { value: 'around', label: 'Around', meaning: 'Moon beside the summit', moon: [28, 8] },
  { value: 'nearby', label: 'Nearby', meaning: 'Moon in the same view', moon: [41, 5] },
];

/** A peak and the Moon at the choice's distance from it: decorative, the words carry the meaning. */
function Preview({ moon: [cx, cy] }: { moon: [number, number] }) {
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true" className={styles.preview}>
      <path d="M1 31 L17 13 L23 19 L27 16 L41 31 Z" className={styles.peak} />
      <circle cx={cx} cy={cy} r="4" className={styles.moon} />
    </svg>
  );
}

/** Settings › Map: the Alps alignments switch and how close the Moon must pass a summit. */
export function AlpsOptions() {
  const on = useAppStore((s) => s.alpsAlignments);
  const closeness = useAppStore((s) => s.alpsCloseness);
  const store = useAppStore.getState;
  return (
    <fieldset className={controls.group}>
      <legend className={controls.groupTitle}>Map</legend>
      <div>
        <label className={controls.check}>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            aria-describedby="alps-hint"
            onChange={(e) => {
              store().setAlpsAlignments(e.target.checked);
            }}
          />
          Alps alignments
        </label>
        <p id="alps-hint" className={controls.hint}>
          Summits the Moon passes around today, seen from your place.
        </p>
      </div>
      <fieldset className={styles.closeness} disabled={!on}>
        <legend className={styles.title}>How close</legend>
        {CHOICES.map(({ value, label, meaning, moon }) => (
          <label key={value} className={styles.choice}>
            <input
              type="radio"
              name="alps-closeness"
              value={value}
              checked={closeness === value}
              onChange={() => {
                store().setAlpsCloseness(value);
              }}
            />
            <Preview moon={moon} />
            <span>
              <span className={styles.name}>{label}</span>
              <span className={styles.meaning}>{meaning}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </fieldset>
  );
}
