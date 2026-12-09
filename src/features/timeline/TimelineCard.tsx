import { useState } from 'react';
import { useAppStore } from '../../app/store';
import {
  adjacentWindowInstant,
  localTicks,
  timeWindow,
  type TimeSpan,
} from '../../core/time/window';
import { localDayBounds } from '../../core/time/zone';
import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';
import controls from '../shared/controls.module.css';
import { formatClock, formatShortDate, formatWeekdayDay } from '../shared/format';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';
import { cachedMoonTrack, DAY_TRACK_STEP_MINUTES } from '../shared/moonTrack';
import { AltitudeChart, CHART_HEIGHT } from './AltitudeChart';
import { AltitudeTable } from './AltitudeTable';
import { AXIS_GUTTER_REM, type AxisLabel } from './chartGeometry';
import styles from './TimelineCard.module.css';
import { TimeSlider } from './TimeSlider';
import { useElementWidth } from './useElementWidth';

interface SpanOption {
  /** Also, lower-cased, what screen readers hear after "Previous" / "Next". */
  label: string;
  /** Chart sampling: well under a pixel of interpolation error at every width. */
  trackMinutes: number;
  sliderMinutes: number;
  tableHours: 1 | 6;
  /** Vertical gridlines every so many local hours (labels thin out when they would touch). */
  tickHours: 1 | 3 | 24;
}

const SPANS: Record<TimeSpan, SpanOption> = {
  '6h': { label: '6 hours', trackMinutes: 5, sliderMinutes: 1, tableHours: 1, tickHours: 1 },
  // The day chart shares its track with the sky dial's day path (one cache entry).
  '1d': {
    label: 'Day',
    trackMinutes: DAY_TRACK_STEP_MINUTES,
    sliderMinutes: 1,
    tableHours: 1,
    tickHours: 3,
  },
  '7d': { label: 'Week', trackMinutes: 30, sliderMinutes: 10, tableHours: 6, tickHours: 24 },
};

function windowLabel(span: TimeSpan, start: Date, end: Date, timeZone: string): string {
  if (span === '1d') return formatShortDate(start, timeZone);
  if (span === '7d') {
    const lastDay = new Date(end.getTime() - 1);
    return `${formatShortDate(start, timeZone)} to ${formatShortDate(lastDay, timeZone)}`;
  }
  const endsTheDay = localDayBounds(start, timeZone).end.getTime() === end.getTime();
  const endClock = endsTheDay ? '24:00' : formatClock(end, timeZone);
  return `${formatShortDate(start, timeZone)}, ${formatClock(start, timeZone)} to ${endClock}`;
}

/** Hour labels at each tick, or (week) day names centred between midnights. */
function axisLabels(span: TimeSpan, ticks: readonly Date[], endMs: number, timeZone: string) {
  return ticks.map((tick, i): AxisLabel => {
    if (span !== '7d') {
      return {
        ms: tick.getTime(),
        text: formatClock(tick, timeZone),
        anchor: i === 0 ? 'start' : 'middle',
      };
    }
    const next = ticks[i + 1]?.getTime() ?? endMs;
    return {
      ms: (tick.getTime() + next) / 2,
      text: formatWeekdayDay(tick, timeZone),
      anchor: 'middle',
    };
  });
}

/**
 * Gridlines and labels of a window. Only a new window changes them: scrubbing inside it gets the
 * same arrays back, so the chart's static layers skip their render.
 */
const axisFor = memoizeLast((span: TimeSpan, startMs: number, endMs: number, timeZone: string) => {
  const ticks = localTicks(new Date(startMs), new Date(endMs), timeZone, SPANS[span].tickHours);
  return {
    gridMs: ticks.map((tick) => tick.getTime()),
    labels: axisLabels(span, ticks, endMs, timeZone),
  };
});

function Timeline() {
  const [span, setSpan] = useState<TimeSpan>('1d');
  const [chartRef, width] = useElementWidth<HTMLDivElement>();
  // The label column is measured from a rem-sized probe, so it follows the reader's font size.
  const [gutterRef, gutter] = useElementWidth<HTMLDivElement>();
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const { timeZone, position } = useMoonSky();
  const option = SPANS[span];

  const { start, end } = timeWindow(instant, span, timeZone);
  const startMs = start.getTime();
  const endMs = end.getTime();
  const track = cachedMoonTrack(observer, startMs, endMs, option.trackMinutes, refraction);
  const axis = axisFor(span, startMs, endMs, timeZone);
  const setInstant = (next: Date) => useAppStore.getState().setInstant(next);
  // A click on the chart's last sample (the window end) stays on the window's last step.
  const pick = (time: Date) =>
    setInstant(new Date(Math.min(time.getTime(), endMs - option.sliderMinutes * 60_000)));

  return (
    <>
      <div className={styles.toolbar}>
        <fieldset className={styles.spans}>
          <legend className="visually-hidden">Time span</legend>
          <div className={controls.segments}>
            {(Object.keys(SPANS) as TimeSpan[]).map((value) => (
              <label key={value} className={controls.segment}>
                <input
                  type="radio"
                  name="timeline-span"
                  value={value}
                  checked={span === value}
                  onChange={() => setSpan(value)}
                />
                {SPANS[value].label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className={styles.window} data-testid="timeline-window">
          {windowLabel(span, start, end, timeZone)}
        </p>
        <div className={styles.nav}>
          <button
            type="button"
            className={controls.secondary}
            onClick={() => setInstant(adjacentWindowInstant(instant, span, -1, timeZone))}
          >
            Previous<span className="visually-hidden"> {option.label.toLowerCase()}</span>
          </button>
          <button
            type="button"
            className={controls.secondary}
            onClick={() => useAppStore.getState().setInstantToNow()}
          >
            Now
          </button>
          <button
            type="button"
            className={controls.secondary}
            onClick={() => setInstant(adjacentWindowInstant(instant, span, 1, timeZone))}
          >
            Next<span className="visually-hidden"> {option.label.toLowerCase()}</span>
          </button>
        </div>
      </div>
      <div ref={chartRef} className={styles.chart} style={{ height: CHART_HEIGHT }}>
        <div ref={gutterRef} className={styles.probe} style={{ width: `${AXIS_GUTTER_REM}rem` }} />
        {width > 0 && gutter > 0 ? (
          <AltitudeChart
            width={width}
            gutter={gutter}
            startMs={startMs}
            endMs={endMs}
            track={track}
            timeZone={timeZone}
            instantMs={instant.getTime()}
            altitudeDeg={position.altitudeDeg}
            gridMs={axis.gridMs}
            labels={axis.labels}
            onPick={pick}
          />
        ) : null}
      </div>
      <TimeSlider
        gutter={gutter}
        startMs={startMs}
        endMs={endMs}
        stepMinutes={option.sliderMinutes}
        instant={instant}
        timeZone={timeZone}
        altitudeDeg={position.altitudeDeg}
      />
      <p className={cardStyles.note}>
        Local time in {timeZone}. Cloud cover joins this chart once the weather forecast is
        connected.
      </p>
      <AltitudeTable
        observer={observer}
        startMs={startMs}
        endMs={endMs}
        everyHours={option.tableHours}
        refraction={refraction}
        timeZone={timeZone}
        withDay={span === '7d'}
      />
    </>
  );
}

/** The Moon's altitude over a 6-hour, 1-day or 1-week window, and the slider that moves time. */
export function TimelineCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="timeline-heading" heading="Timeline" className={className}>
      <Timeline />
    </Card>
  );
}
