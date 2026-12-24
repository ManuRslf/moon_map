import { useState } from 'react';
import { useAppStore } from '../../app/store';
import { moonEventsBetween, type MoonEvent } from '../../core/astro/moonEvents';
import type { Observer } from '../../core/types';
import {
  adjacentWindowInstant,
  localTicks,
  timeWindow,
  type TimeSpan,
} from '../../core/time/window';
import { localDayBounds } from '../../core/time/zone';
import controls from '../shared/controls.module.css';
import { formatClock, formatShortDate, formatWeekdayDay } from '../shared/format';
import { IconChevronLeft, IconChevronRight } from '../shared/icons';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';
import { cachedMoonTrack, DAY_TRACK_STEP_MINUTES } from '../shared/moonTrack';
import { IconButton } from '../shared/Tip';
import { useWeatherNow } from '../shared/useWeatherNow';
import { AltitudeChart, CHART_HEIGHT, type ChartEvent } from './AltitudeChart';
import { AltitudeTable } from './AltitudeTable';
import { AXIS_GUTTER_REM, type AxisLabel } from './chartGeometry';
import styles from './Timeline.module.css';
import { TimeSlider } from './TimeSlider';
import { useElementWidth } from './useElementWidth';

interface SpanOption {
  /** Also, lower-cased, what screen readers hear after "Previous" / "Next". */
  label: string;
  /** On the span control, where room is short. */
  short: string;
  /** Chart sampling: well under a pixel of interpolation error at every width. */
  trackMinutes: number;
  sliderMinutes: number;
  tableHours: 1 | 6;
  /** Vertical gridlines every so many local hours (labels thin out when they would touch). */
  tickHours: 1 | 3 | 24;
}

const SPANS: Record<TimeSpan, SpanOption> = {
  '6h': {
    label: '6 hours',
    short: '6 h',
    trackMinutes: 5,
    sliderMinutes: 1,
    tableHours: 1,
    tickHours: 1,
  },
  // The day chart shares its track with the sky dial's day path (one cache entry).
  '1d': {
    label: 'Day',
    short: 'Day',
    trackMinutes: DAY_TRACK_STEP_MINUTES,
    sliderMinutes: 1,
    tableHours: 1,
    tickHours: 3,
  },
  '7d': {
    label: 'Week',
    short: 'Week',
    trackMinutes: 30,
    sliderMinutes: 10,
    tableHours: 6,
    tickHours: 24,
  },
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
      // Centred, the first one too: it may reach into the gutter's empty bottom corner, and so it
      // leaves its neighbour room (a start-anchored first label cost the narrow chart its 06:00).
      return { ms: tick.getTime(), text: formatClock(tick, timeZone), anchor: 'middle' };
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

/** A 6-hour or week window's Moon events (computed once per window). */
const windowEvents = memoizeLast(
  (observer: Observer, startMs: number, endMs: number, refraction: boolean) =>
    moonEventsBetween(observer, new Date(startMs), new Date(endMs), { refraction }).events,
);

/** The moonrises and moonsets among a window's events, for the chart's markers. */
const riseAndSet = memoizeLast((events: readonly MoonEvent[]): ChartEvent[] =>
  events.flatMap(({ kind, time }) => (kind === 'transit' ? [] : [{ kind, ms: time.getTime() }])),
);

/**
 * The Moon's altitude over a 6-hour, 1-day or 1-week window, and the slider that moves time.
 * Shown in the time pill's panel.
 */
export function Timeline() {
  const [span, setSpan] = useState<TimeSpan>('1d');
  const [chartRef, width] = useElementWidth<HTMLDivElement>();
  // The label column is measured from a rem-sized probe, so it follows the reader's font size.
  const [gutterRef, gutter] = useElementWidth<HTMLDivElement>();
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const { timeZone, position, day } = useMoonSky();
  const { forecast } = useWeatherNow();
  const option = SPANS[span];

  const { start, end } = timeWindow(instant, span, timeZone);
  const startMs = start.getTime();
  const endMs = end.getTime();
  const track = cachedMoonTrack(observer, startMs, endMs, option.trackMinutes, refraction);
  const axis = axisFor(span, startMs, endMs, timeZone);
  // The Day window is the shared sky's local day, whose events are already computed.
  const events = riseAndSet(
    span === '1d' ? day.events : windowEvents(observer, startMs, endMs, refraction),
  );
  const setInstant = (next: Date) => useAppStore.getState().setInstant(next);
  // A click on the chart's last sample (the window end) stays on the window's last step.
  const pick = (time: Date) =>
    setInstant(new Date(Math.min(time.getTime(), endMs - option.sliderMinutes * 60_000)));

  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.window} data-testid="timeline-window">
          {windowLabel(span, start, end, timeZone)}
        </p>
        <div className={styles.nav}>
          <IconButton
            label={`Previous ${option.label.toLowerCase()}`}
            onClick={() => setInstant(adjacentWindowInstant(instant, span, -1, timeZone))}
          >
            <IconChevronLeft />
          </IconButton>
          <button
            type="button"
            className={controls.primary}
            onClick={() => useAppStore.getState().setInstantToNow()}
          >
            Now
          </button>
          <IconButton
            label={`Next ${option.label.toLowerCase()}`}
            onClick={() => setInstant(adjacentWindowInstant(instant, span, 1, timeZone))}
          >
            <IconChevronRight />
          </IconButton>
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
            events={events}
            eventLabels={span !== '7d'}
            timeZone={timeZone}
            instantMs={instant.getTime()}
            altitudeDeg={position.altitudeDeg}
            forecast={forecast}
            gridMs={axis.gridMs}
            labels={axis.labels}
            onPick={pick}
          />
        ) : null}
      </div>
      <div className={styles.slider}>
        <TimeSlider
          gutter={gutter}
          startMs={startMs}
          endMs={endMs}
          stepMinutes={option.sliderMinutes}
          instant={instant}
          timeZone={timeZone}
          altitudeDeg={position.altitudeDeg}
        />
      </div>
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
                aria-label={SPANS[value].label}
                onChange={() => setSpan(value)}
              />
              {SPANS[value].short}
            </label>
          ))}
        </div>
      </fieldset>
      <AltitudeTable
        observer={observer}
        startMs={startMs}
        endMs={endMs}
        everyHours={option.tableHours}
        refraction={refraction}
        timeZone={timeZone}
        withDay={span === '7d'}
        forecast={forecast}
      />
    </>
  );
}
