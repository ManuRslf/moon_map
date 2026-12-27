import { memo, useId, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { TrackPoint } from '../../core/astro/track';
import { cloudsAt } from '../../core/weather/clouds';
import type { PlaceForecast } from '../../core/weather/types';
import { formatAltitude, formatClock, formatClouds } from '../shared/format';
import styles from './AltitudeChart.module.css';
import {
  cloudBand,
  linePath,
  msAt,
  nearestPoint,
  thinLabels,
  xOf,
  yOf,
  type AxisLabel,
  type ChartFrame,
} from './chartGeometry';
import { holdTime } from './holdTime';

/** Plot box inside the SVG: +90° at PLOT_TOP, −90° at PLOT_TOP + PLOT_HEIGHT. */
const PLOT_TOP = 8;
const PLOT_HEIGHT = 140;
const PLOT_BOTTOM = PLOT_TOP + PLOT_HEIGHT;
const AXIS_BAND = 24;
export const CHART_HEIGHT = PLOT_BOTTOM + AXIS_BAND;
const GRID_ALTITUDES = [60, 30, -30, -60] as const;

/** A moonrise or moonset inside the window. */
export interface ChartEvent {
  kind: 'rise' | 'set';
  ms: number;
}

const EVENT_LABEL = { rise: 'Rise', set: 'Set' } as const;
/** Room an event label needs beside its dot (estimated, like the axis labels). */
const EVENT_LABEL_PX = 34;

/** Less than this is a finger settling, px. */
const SLOP_PX = 3;

/** Half the hover readout's width, with the clouds in it (estimated). */
const READOUT_PX = 150;

interface LayerProps {
  clipId: string;
  frame: ChartFrame;
  track: readonly TrackPoint[];
  events: readonly ChartEvent[];
  /** Print "Rise" / "Set" beside the dots (the week view has too many). */
  eventLabels: boolean;
  /** Vertical gridlines (local hours or midnights). */
  gridMs: readonly number[];
  labels: readonly AxisLabel[];
  /** The clouds behind the curve; null when there is no forecast. */
  forecast: PlaceForecast | null;
}

/**
 * Everything that changes only with the window or the width: grid, curve and labels. Memoised,
 * so a slider step redraws only the current-instant marker.
 */
const ChartLayers = memo(function ChartLayers({
  clipId,
  frame,
  track,
  events,
  eventLabels,
  gridMs,
  labels,
  forecast,
}: LayerProps) {
  const horizonY = yOf(frame, 0);
  const line = linePath(frame, track);
  const left = xOf(frame, frame.startMs);
  const right = xOf(frame, frame.endMs);
  const area = line ? `${line} L${right},${horizonY} L${left},${horizonY} Z` : '';
  const labelX = frame.gutter - 4;
  const clouds = cloudBand(frame, forecast);
  return (
    <>
      <defs>
        <clipPath id={`${clipId}above`}>
          <rect x={0} y={0} width={frame.width} height={horizonY} />
        </clipPath>
        <clipPath id={`${clipId}below`}>
          <rect x={0} y={horizonY} width={frame.width} height={CHART_HEIGHT - horizonY} />
        </clipPath>
      </defs>

      {clouds.band ? (
        <>
          <path d={clouds.band} className={styles.clouds} data-testid="cloud-band" />
          <path d={clouds.middle} className={styles.cloudsMiddle} />
        </>
      ) : null}

      {gridMs.map((ms) => {
        const x = xOf(frame, ms);
        return (
          <line key={ms} x1={x} x2={x} y1={PLOT_TOP} y2={PLOT_BOTTOM} className={styles.grid} />
        );
      })}
      {GRID_ALTITUDES.map((alt) => {
        const y = yOf(frame, alt);
        return <line key={alt} x1={left} x2={right} y1={y} y2={y} className={styles.grid} />;
      })}

      <path d={area} clipPath={`url(#${clipId}above)`} className={styles.area} />
      <line x1={left} x2={right} y1={horizonY} y2={horizonY} className={styles.horizon} />
      <path d={line} clipPath={`url(#${clipId}below)`} className={styles.lineBelow} />
      <path d={line} clipPath={`url(#${clipId}above)`} className={styles.line} />

      {GRID_ALTITUDES.map((alt) => (
        <text key={alt} x={labelX} y={yOf(frame, alt)} className={styles.axisLabel}>
          {formatAltitude(alt, 0)}
        </text>
      ))}
      <text x={labelX} y={horizonY} className={styles.axisLabel}>
        Horizon
      </text>
      {clouds.band ? (
        <>
          <text x={right} y={PLOT_TOP + 10} className={styles.cloudsLabel}>
            Clouds 100%
          </text>
          <text x={right} y={PLOT_BOTTOM - 4} className={styles.cloudsLabel}>
            0%
          </text>
        </>
      ) : null}
      {events.map(({ kind, ms }) => {
        const x = xOf(frame, ms);
        // The label sits on the empty side: left of a rise (the Moon is still down before it),
        // right of a set; dropped where it would leave the plot.
        const rise = kind === 'rise';
        const fits = rise ? x - EVENT_LABEL_PX > frame.gutter : x + EVENT_LABEL_PX < frame.width;
        return (
          <g key={`${kind}-${ms}`}>
            <circle cx={x} cy={horizonY} r={4.5} className={rise ? styles.rise : styles.set} />
            {eventLabels && fits ? (
              <text
                x={rise ? x - 7 : x + 7}
                y={horizonY - 9}
                textAnchor={rise ? 'end' : 'start'}
                className={styles.label}
              >
                {EVENT_LABEL[kind]}
              </text>
            ) : null}
          </g>
        );
      })}
      {thinLabels(frame, labels).map((label) => (
        <text
          key={label.ms}
          x={xOf(frame, label.ms)}
          y={PLOT_BOTTOM + 17}
          textAnchor={label.anchor}
          className={styles.label}
        >
          {label.text}
        </text>
      ))}
    </>
  );
});

interface Props extends Omit<LayerProps, 'clipId' | 'frame'> {
  width: number;
  gutter: number;
  startMs: number;
  endMs: number;
  timeZone: string;
  /** The app's instant and the Moon's exact altitude then. */
  instantMs: number;
  altitudeDeg: number;
  /** Called with a sample's time when the chart is clicked or tapped. */
  onPick: (time: Date) => void;
  /** Called with the time under the pointer as it is pulled along the chart. */
  onSlide: (ms: number) => void;
}

/**
 * The Moon's altitude across the window: solid above the horizon, dashed below (as on the map),
 * a soft wash while it is up, moonrise and moonset dots in their map colours, and the current
 * instant as a hairline and a dot. Behind it the forecast clouds, on their own scale, labelled on
 * the right. Pointer-only extras (crosshair, click or pull to set the time) duplicate the slider,
 * which is the accessible control, so the SVG is hidden from assistive technology.
 */
export function AltitudeChart({
  width,
  gutter,
  startMs,
  endMs,
  track,
  events,
  eventLabels,
  timeZone,
  instantMs,
  altitudeDeg,
  gridMs,
  labels,
  forecast,
  onPick,
  onSlide,
}: Props) {
  const clipId = useId();
  // The hovered sample belongs to one window: a new window forgets it.
  const [hover, setHover] = useState<{ point: TrackPoint; startMs: number } | null>(null);
  const hovered = hover?.startMs === startMs ? hover.point : null;
  const frame = useMemo<ChartFrame>(
    () => ({ width, gutter, top: PLOT_TOP, height: PLOT_HEIGHT, startMs, endMs }),
    [width, gutter, startMs, endMs],
  );
  const nowX = xOf(frame, instantMs);
  /** Where the pointer went down, and whether it has pulled the time along since. */
  const press = useRef<{ x: number; pulls: boolean } | null>(null);

  const xIn = (event: MouseEvent<SVGSVGElement>) =>
    event.clientX - event.currentTarget.getBoundingClientRect().left;
  const pointAt = (event: MouseEvent<SVGSVGElement>) =>
    nearestPoint(track, msAt(frame, xIn(event)));

  const hoverClouds = hovered && forecast && cloudsAt(forecast, hovered.time);
  const hoverX = hovered ? xOf(frame, hovered.time.getTime()) : 0;
  const readoutAnchor =
    hoverX > width - READOUT_PX ? 'end' : hoverX < READOUT_PX ? 'start' : 'middle';
  const readoutX =
    readoutAnchor === 'end' ? hoverX - 6 : readoutAnchor === 'start' ? hoverX + 6 : hoverX;

  return (
    <svg
      className={styles.chart}
      width={width}
      height={CHART_HEIGHT}
      viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
      aria-hidden="true"
      data-testid="altitude-chart"
      data-moves-time=""
      onPointerDown={(event) => {
        press.current = { x: event.clientX, pulls: false };
      }}
      onPointerMove={(event) => {
        const pressed = event.buttons > 0 ? press.current : null;
        if (pressed && !pressed.pulls && Math.abs(event.clientX - pressed.x) > SLOP_PX) {
          pressed.pulls = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          setHover(null);
          holdTime(event.pointerType);
        }
        if (pressed?.pulls) {
          onSlide(msAt(frame, xIn(event)));
          return;
        }
        const point = pointAt(event);
        setHover(point ? { point, startMs } : null);
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(event) => {
        // The click that ends a pull says nothing new.
        if (press.current?.pulls) return;
        const point = pointAt(event);
        if (point) onPick(point.time);
      }}
    >
      <ChartLayers
        clipId={clipId}
        frame={frame}
        track={track}
        events={events}
        eventLabels={eventLabels}
        gridMs={gridMs}
        labels={labels}
        forecast={forecast}
      />

      {hovered ? (
        <g>
          <line x1={hoverX} x2={hoverX} y1={PLOT_TOP} y2={PLOT_BOTTOM} className={styles.horizon} />
          <text
            x={readoutX}
            y={PLOT_TOP + 12}
            textAnchor={readoutAnchor}
            className={styles.readout}
          >
            {formatClock(hovered.time, timeZone)}, {formatAltitude(hovered.altitudeDeg)}
            {hoverClouds ? `, clouds ${formatClouds(hoverClouds)}` : ''}
          </text>
        </g>
      ) : null}

      <line x1={nowX} x2={nowX} y1={PLOT_TOP} y2={PLOT_BOTTOM} className={styles.now} />
      <circle cx={nowX} cy={yOf(frame, altitudeDeg)} r={5} className={styles.dot} />
    </svg>
  );
}
