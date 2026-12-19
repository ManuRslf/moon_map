import type { TrackPoint } from '../../core/astro/track';
import { cloudsAt } from '../../core/weather/clouds';
import type { PlaceForecast } from '../../core/weather/types';

/**
 * Width of the left column for the altitude labels ("Horizon" is the longest), in rem so it grows
 * with the reader's font size. It sits outside the plot so the curve never runs under the labels;
 * the time slider is indented by the same amount.
 */
export const AXIS_GUTTER_REM = 3.25;

/**
 * The time slider's thumb radius, and the plot's inset on both sides of the time axis, so the
 * thumb centre travels exactly over the window. The slider's CSS takes the thumb size from it.
 */
export const PLOT_INSET_X = 10;

/** Pixel box of the altitude plot and the time window it shows. */
export interface ChartFrame {
  width: number;
  /** Label column on the left, px. */
  gutter: number;
  /** y of +90°. */
  top: number;
  /** Pixels from +90° to −90°. */
  height: number;
  startMs: number;
  endMs: number;
}

const plotLeft = (frame: ChartFrame) => frame.gutter + PLOT_INSET_X;
const plotWidth = (frame: ChartFrame) => frame.width - plotLeft(frame) - PLOT_INSET_X;

export function xOf(frame: ChartFrame, ms: number): number {
  const fraction = (ms - frame.startMs) / (frame.endMs - frame.startMs);
  return plotLeft(frame) + fraction * plotWidth(frame);
}

/** The instant under x, clamped to the window. */
export function msAt(frame: ChartFrame, x: number): number {
  const fraction = Math.min(1, Math.max(0, (x - plotLeft(frame)) / plotWidth(frame)));
  return frame.startMs + fraction * (frame.endMs - frame.startMs);
}

/** +90° at the top, the horizon in the middle, −90° at the bottom. */
export function yOf(frame: ChartFrame, altitudeDeg: number): number {
  return frame.top + ((90 - altitudeDeg) / 180) * frame.height;
}

const round1 = (n: number) => Number(n.toFixed(1));

/** SVG path data through the track, coordinates to 0.1 px. */
export function linePath(frame: ChartFrame, points: readonly TrackPoint[]): string {
  return points
    .map((p, i) => {
      const x = round1(xOf(frame, p.time.getTime()));
      const y = round1(yOf(frame, p.altitudeDeg));
      return `${i === 0 ? 'M' : 'L'}${x},${y}`;
    })
    .join(' ');
}

/**
 * The forecast clouds across the window, as SVG paths on the plot's full height (0% at its bottom,
 * 100% at its top): the range that holds 8 runs in 10, and the middle run. Hours without a
 * forecast are left out.
 */
export function cloudBand(
  frame: ChartFrame,
  forecast: PlaceForecast | null,
): { band: string; middle: string } {
  const y = (percent: number) => round1(frame.top + (1 - percent / 100) * frame.height);
  const line = (points: readonly string[]) => `M${points.join(' L')}`;
  const bands: string[] = [];
  const middles: string[] = [];
  let top: string[] = [];
  let bottom: string[] = [];
  let middle: string[] = [];
  const endStretch = () => {
    if (middle.length === 0) return;
    bands.push(`${line([...top, ...bottom.reverse()])} Z`);
    middles.push(line(middle));
    top = [];
    bottom = [];
    middle = [];
  };
  for (const ms of forecast?.hours ?? []) {
    if (ms < frame.startMs || ms > frame.endMs) continue;
    const clouds = forecast && cloudsAt(forecast, new Date(ms));
    if (!clouds) {
      endStretch();
      continue;
    }
    const x = round1(xOf(frame, ms));
    top.push(`${x},${y(clouds.high90)}`);
    bottom.push(`${x},${y(clouds.low10)}`);
    middle.push(`${x},${y(clouds.median)}`);
  }
  endStretch();
  return { band: bands.join(' '), middle: middles.join(' ') };
}

/** The sample closest in time to `ms` (track sorted by time). */
export function nearestPoint(points: readonly TrackPoint[], ms: number): TrackPoint | undefined {
  let low = 0;
  let high = points.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if ((points[mid]?.time.getTime() ?? 0) <= ms) low = mid;
    else high = mid;
  }
  const a = points[low];
  const b = points[high];
  if (!a || !b) return a ?? b;
  return Math.abs(b.time.getTime() - ms) < Math.abs(a.time.getTime() - ms) ? b : a;
}

/** A label under the time axis, centred on `ms` unless anchored at its start. */
export interface AxisLabel {
  ms: number;
  text: string;
  anchor: 'start' | 'middle';
}

/** Rough advance of one character of the 12 px tabular axis text, px. */
const CHAR_WIDTH_PX = 7;
const LABEL_GAP_PX = 8;

function fits(frame: ChartFrame, labels: readonly AxisLabel[]): boolean {
  let lastRight = -Infinity;
  for (const label of labels) {
    const x = xOf(frame, label.ms);
    const width = label.text.length * CHAR_WIDTH_PX;
    const left = label.anchor === 'start' ? x : x - width / 2;
    if (left < lastRight + LABEL_GAP_PX) return false;
    lastRight = left + width;
  }
  return true;
}

/**
 * Every label if they all fit (estimated widths), else every 2nd, 3rd… — the smallest regular
 * stride without collisions, so the axis stays evenly spaced.
 */
export function thinLabels(frame: ChartFrame, labels: readonly AxisLabel[]): AxisLabel[] {
  for (let stride = 1; stride < labels.length; stride += 1) {
    const kept = labels.filter((_, i) => i % stride === 0);
    if (fits(frame, kept)) return kept;
  }
  return labels.slice(0, 1);
}
