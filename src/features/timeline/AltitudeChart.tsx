import { memo, useId, useMemo, useState, type MouseEvent } from 'react';
import type { TrackPoint } from '../../core/astro/track';
import { formatAltitude, formatClock } from '../shared/format';
import styles from './AltitudeChart.module.css';
import {
  linePath,
  msAt,
  nearestPoint,
  thinLabels,
  xOf,
  yOf,
  type AxisLabel,
  type ChartFrame,
} from './chartGeometry';

/** Plot box inside the SVG: +90° at PLOT_TOP, −90° at PLOT_TOP + PLOT_HEIGHT. */
const PLOT_TOP = 8;
const PLOT_HEIGHT = 140;
const PLOT_BOTTOM = PLOT_TOP + PLOT_HEIGHT;
const AXIS_BAND = 24;
export const CHART_HEIGHT = PLOT_BOTTOM + AXIS_BAND;
const GRID_ALTITUDES = [60, 30, -30, -60] as const;

interface LayerProps {
  clipId: string;
  frame: ChartFrame;
  track: readonly TrackPoint[];
  /** Vertical gridlines (local hours or midnights). */
  gridMs: readonly number[];
  labels: readonly AxisLabel[];
}

/**
 * Everything that changes only with the window or the width: grid, curve and labels. Memoised,
 * so a slider step redraws only the current-instant marker.
 */
const ChartLayers = memo(function ChartLayers({
  clipId,
  frame,
  track,
  gridMs,
  labels,
}: LayerProps) {
  const horizonY = yOf(frame, 0);
  const line = linePath(frame, track);
  const left = xOf(frame, frame.startMs);
  const right = xOf(frame, frame.endMs);
  const area = line ? `${line} L${right},${horizonY} L${left},${horizonY} Z` : '';
  const labelX = frame.gutter - 4;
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
}

/**
 * The Moon's altitude across the window: solid above the horizon, dashed below (as on the map),
 * a soft wash while it is up, and the current instant as a hairline and a dot. Pointer-only
 * extras (crosshair, click to set the time) duplicate the slider, which is the accessible
 * control, so the SVG is hidden from assistive technology.
 */
export function AltitudeChart({
  width,
  gutter,
  startMs,
  endMs,
  track,
  timeZone,
  instantMs,
  altitudeDeg,
  gridMs,
  labels,
  onPick,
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

  function pointAt(event: MouseEvent<SVGSVGElement>): TrackPoint | undefined {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    return nearestPoint(track, msAt(frame, x));
  }

  const hoverX = hovered ? xOf(frame, hovered.time.getTime()) : 0;
  const readoutAnchor = hoverX > width - 96 ? 'end' : hoverX < 96 ? 'start' : 'middle';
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
      onPointerMove={(event) => {
        const point = pointAt(event);
        setHover(point ? { point, startMs } : null);
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(event) => {
        const point = pointAt(event);
        if (point) onPick(point.time);
      }}
    >
      <ChartLayers clipId={clipId} frame={frame} track={track} gridMs={gridMs} labels={labels} />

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
          </text>
        </g>
      ) : null}

      <line x1={nowX} x2={nowX} y1={PLOT_TOP} y2={PLOT_BOTTOM} className={styles.now} />
      <circle cx={nowX} cy={yOf(frame, altitudeDeg)} r={5} className={styles.dot} />
    </svg>
  );
}
