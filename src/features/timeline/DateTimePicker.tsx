import { useState, type ChangeEvent } from 'react';
import { useAppStore } from '../../app/store';
import {
  instantToWallTime,
  wallTimeToInstant,
  type WallTime,
  type WallTimeResolution,
} from '../../core/time/zone';
import { formatClock, formatLocalDate, formatUtcOffset, pad } from '../shared/format';
import { useTimeZone } from '../shared/useTimeZone';
import styles from './DateTimePicker.module.css';

const hhmm = (w: Pick<WallTime, 'hour' | 'minute'>) => `${pad(w.hour)}:${pad(w.minute)}`;

/** A message about the last input; shown only while the instant and zone it was about remain. */
interface Note {
  text: string;
  instant: Date;
  timeZone: string;
}

function adjustmentText(
  resolution: Exclude<WallTimeResolution, 'exact'>,
  requested: WallTime,
  instant: Date,
  timeZone: string,
): string {
  const asked = hhmm(requested);
  const shown = formatClock(instant, timeZone);
  return resolution === 'nonexistent-shifted-forward'
    ? `${asked} doesn't exist on that day in ${timeZone}: clocks jump forward. Showing ${shown}.`
    : `${asked} happens twice on that day in ${timeZone}: clocks go back. Showing the first one.`;
}

/** Date and time inputs expressed in the place's own time zone (never the browser's). */
export function DateTimePicker() {
  const instant = useAppStore((s) => s.instant);
  const timeZone = useTimeZone();
  const [note, setNote] = useState<Note | null>(null);

  const wall = instantToWallTime(instant, timeZone);
  const dateValue = `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}`;
  const utc = instant.toISOString();

  function commit(next: WallTime) {
    const { instant: resolved, resolution } = wallTimeToInstant(next, timeZone);
    useAppStore.getState().setInstant(resolved);
    setNote(
      resolution === 'exact'
        ? null
        : {
            text: adjustmentText(resolution, next, resolved, timeZone),
            instant: resolved,
            timeZone,
          },
    );
  }

  function onDate(event: ChangeEvent<HTMLInputElement>) {
    const { value } = event.target;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      // Browsers accept years up to 275760; an empty value is just a field being edited.
      if (value) setNote({ text: 'Pick a year between 0000 and 9999.', instant, timeZone });
      return;
    }
    commit({ ...wall, year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) });
  }

  function onTime(event: ChangeEvent<HTMLInputElement>) {
    const match = /^(\d{2}):(\d{2})/.exec(event.target.value);
    if (!match) return;
    commit({ ...wall, hour: Number(match[1]), minute: Number(match[2]) });
  }

  const noteText = note?.instant === instant && note.timeZone === timeZone ? note.text : '';

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Date and local time</legend>
      <div className={styles.row}>
        <label className={styles.field}>
          <span>Date</span>
          <input
            id="date-input"
            type="date"
            name="date"
            value={dateValue}
            onChange={onDate}
            required
          />
        </label>
        <label className={styles.field}>
          <span>Time</span>
          <input type="time" name="time" step={60} value={hhmm(wall)} onChange={onTime} required />
        </label>
        <button
          type="button"
          className={styles.now}
          onClick={() => {
            setNote(null);
            useAppStore.getState().setInstantToNow();
          }}
        >
          Now
        </button>
      </div>
      <p className={styles.zone}>
        {formatLocalDate(instant, timeZone)}, {timeZone} ({formatUtcOffset(wall.offsetMinutes)}). In
        UTC: {utc.slice(0, 10)} {utc.slice(11, 16)}.
      </p>
      <p className={styles.note} aria-live="polite">
        {noteText}
      </p>
    </fieldset>
  );
}
