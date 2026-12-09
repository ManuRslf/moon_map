import { memo, useState } from 'react';
import { moonPosition } from '../../core/astro/moon';
import { localTicks } from '../../core/time/window';
import type { Observer } from '../../core/types';
import { formatAltitude, formatBearing, formatClock, formatWeekdayDay } from '../shared/format';
import styles from './TimelineCard.module.css';

interface Props {
  observer: Observer;
  startMs: number;
  endMs: number;
  /** A row every so many local hours (on the hour, whatever the clock changes do). */
  everyHours: 1 | 6;
  refraction: boolean;
  timeZone: string;
  /** Week tables name the day on every row. */
  withDay: boolean;
}

/** The chart as a table, computed only while open; skipped while scrubbing inside the window. */
export const AltitudeTable = memo(function AltitudeTable({
  observer,
  startMs,
  endMs,
  everyHours,
  refraction,
  timeZone,
  withDay,
}: Props) {
  const [open, setOpen] = useState(false);
  const rows = open
    ? localTicks(new Date(startMs), new Date(endMs), timeZone, everyHours).map((time) => ({
        time,
        ...moonPosition(observer, time, { refraction }),
      }))
    : [];
  return (
    <details className={styles.table} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Show as a table</summary>
      {open ? (
        <table>
          <thead>
            <tr>
              <th scope="col">Local time</th>
              <th scope="col">Altitude</th>
              <th scope="col">Azimuth</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((point) => (
              <tr key={point.time.getTime()}>
                <th scope="row">
                  {withDay ? `${formatWeekdayDay(point.time, timeZone)}, ` : ''}
                  {formatClock(point.time, timeZone)}
                </th>
                <td>{formatAltitude(point.altitudeDeg)}</td>
                <td>{formatBearing(point.azimuthDeg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </details>
  );
});
