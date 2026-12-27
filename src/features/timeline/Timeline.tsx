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
import controls from '../shared/controls.module.css';
import { formatClock, formatDay, formatWeekdayDay } from '../shared/format';
import { IconChevronLeft, IconChevronRight } from '../shared/icons';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';
import { cachedMoonTrack, DAY_TRACK_STEP_MINUTES } from '../shared/moonTrack';
import { IconButton } from '../shared/Tip';
import { useNow } from '../shared/useNow';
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
 * The Moon's altitude over a day, with the clouds, and the slider that moves time. With `more`, also
 * the choice of a 6-hour or 1-week window and the same as a table. In the Moon card.
 */
export function Timeline({ more }: { more: boolean }) {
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
  const now = useNow();
  const jumpTo = (next: Date) => useAppStore.getState().jumpTo(next);
  const stepMs = option.sliderMinutes * 60_000;
  // The window's end belongs to the next one: the chart stops at the last step before it.
  const inWindow = (ms: number) => new Date(Math.min(ms, endMs - stepMs));
  const slide = (ms: number) =>
    useAppStore
      .getState()
      .setInstant(inWindow(startMs + Math.round((ms - startMs) / stepMs) * stepMs));

  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.moment} data-testid="timeline-moment">
          {formatDay(instant, timeZone, now)}, {formatClock(instant, timeZone)}
        </p>
        <div className={styles.nav}>
          <IconButton
            label={`Previous ${option.label.toLowerCase()}`}
            onClick={() => jumpTo(adjacentWindowInstant(instant, span, -1, timeZone))}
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
            onClick={() => jumpTo(adjacentWindowInstant(instant, span, 1, timeZone))}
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
            onPick={(time) => jumpTo(inWindow(time.getTime()))}
            onSlide={slide}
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
      {more ? (
        <>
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
      ) : null}
    </>
  );
}
