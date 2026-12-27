import { useId, type CSSProperties } from 'react';
import { useAppStore } from '../../app/store';
import { formatClock, formatLocalDate } from '../shared/format';
import { PLOT_INSET_X } from './chartGeometry';
import { holdTime, holdTimeByKey } from './holdTime';
import styles from './TimeSlider.module.css';

const MINUTE_MS = 60_000;
/** The keys that move a slider. */
const MOVES = /^(Arrow|Page|Home|End)/;

interface Props {
  /** The chart's label column: the slider starts where the plot does. */
  gutter: number;
  startMs: number;
  endMs: number;
  stepMinutes: number;
  instant: Date;
  timeZone: string;
  altitudeDeg: number;
}

/**
 * The app's instant as minutes into the window. The range covers the whole window, like the
 * chart's axis, so the thumb sits under the chart's marker; the last selectable minute is one step
 * before the end, so dragging to the right edge never jumps to the next window. Screen readers
 * hear the local time and the Moon's altitude at every position. While it is held the map behind the
 * card is sharp (holdTime).
 */
export function TimeSlider({
  gutter,
  startMs,
  endMs,
  stepMinutes,
  instant,
  timeZone,
  altitudeDeg,
}: Props) {
  const id = useId();
  const windowMinutes = (endMs - startMs) / MINUTE_MS;
  const last = Math.ceil(windowMinutes / stepMinutes) * stepMinutes - stepMinutes;
  // Floor, not round: from an off-step instant, the next arrow press lands on the next step.
  const offset = Math.floor((instant.getTime() - startMs) / MINUTE_MS / stepMinutes) * stepMinutes;
  const value = Math.min(Math.max(offset, 0), last);
  const side = altitudeDeg > 0 ? 'above' : 'below';
  const valueText =
    `${formatLocalDate(instant, timeZone)}, ${formatClock(instant, timeZone)} local time. ` +
    `Moon ${Math.abs(altitudeDeg).toFixed(1)}° ${side} the horizon.`;

  return (
    <div
      // The thumb's centre travels PLOT_INSET_X in from each end, exactly over the time axis.
      style={
        { marginInlineStart: gutter, '--thumb-size': `${2 * PLOT_INSET_X}px` } as CSSProperties
      }
    >
      <label htmlFor={id} className="visually-hidden">
        Time on the timeline
      </label>
      <input
        id={id}
        type="range"
        className={styles.slider}
        min={0}
        max={windowMinutes}
        step={stepMinutes}
        value={value}
        aria-valuetext={valueText}
        onPointerDown={(event) => holdTime(event.pointerType)}
        onKeyDown={(event) => {
          if (MOVES.test(event.key)) holdTimeByKey();
        }}
        onChange={(event) => {
          const minutes = Math.min(Number(event.target.value), last);
          useAppStore.getState().setInstant(new Date(startMs + minutes * MINUTE_MS));
        }}
      />
    </div>
  );
}
