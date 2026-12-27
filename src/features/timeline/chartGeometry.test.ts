import { describe, expect, it } from 'vitest';
import type { TrackPoint } from '../../core/astro/track';
import type { PlaceForecast } from '../../core/weather/types';
import {
  cloudBand,
  linePath,
  msAt,
  nearestPoint,
  thinLabels,
  PLOT_INSET_X,
  xOf,
  yOf,
  type ChartFrame,
} from './chartGeometry';

// Plot from x = 62 (52 px gutter + 10 px inset) to 462 − 10 = 452: 390 px for the hour.
const frame: ChartFrame = {
  width: 462,
  gutter: 52,
  top: 10,
  height: 180,
  startMs: 0,
  endMs: 3_600_000,
};
const point = (minutes: number, altitudeDeg: number): TrackPoint => ({
  time: new Date(minutes * 60_000),
  azimuthDeg: 180,
  altitudeDeg,
});

describe('chart geometry', () => {
  it('xOf maps start and end to the insets', () => {
    expect(xOf(frame, 0)).toBe(62);
    expect(xOf(frame, 3_600_000)).toBe(462 - PLOT_INSET_X);
    expect(xOf(frame, 1_800_000)).toBe(257);
  });

  it('msAt inverts xOf and clamps', () => {
    expect(msAt(frame, xOf(frame, 900_000))).toBeCloseTo(900_000, 6);
    expect(msAt(frame, 0)).toBe(0);
    expect(msAt(frame, 1000)).toBe(3_600_000);
    expect(msAt(frame, 30)).toBe(0); // in the gutter
  });

  it('yOf puts the horizon in the middle', () => {
    expect(yOf(frame, 90)).toBe(10);
    expect(yOf(frame, 0)).toBe(100);
    expect(yOf(frame, -90)).toBe(190);
    expect(yOf(frame, 45)).toBe(55);
  });

  it('linePath rounds to one decimal', () => {
    expect(linePath(frame, [point(0, 0), point(20, 33.33), point(60, -10)])).toBe(
      'M62,100 L192,66.7 L452,110',
    );
    expect(linePath(frame, [])).toBe('');
  });

  it('nearestPoint picks the closer sample and handles an empty track', () => {
    const track = [point(0, 1), point(10, 2), point(20, 3)];
    expect(nearestPoint(track, 4 * 60_000)?.altitudeDeg).toBe(1);
    expect(nearestPoint(track, 6 * 60_000)?.altitudeDeg).toBe(2);
    expect(nearestPoint(track, 99 * 60_000)?.altitudeDeg).toBe(3);
    expect(nearestPoint(track, -5)?.altitudeDeg).toBe(1);
    expect(nearestPoint([], 0)).toBeUndefined();
  });

  it('thinLabels keeps all labels that fit, else the smallest even stride that does', () => {
    const hourly = [0, 1, 2, 3, 4, 5].map((h) => ({
      ms: h * 600_000, // six labels across the hour-long frame
      text: '18:00',
      anchor: h === 0 ? ('start' as const) : ('middle' as const),
    }));
    expect(thinLabels(frame, hourly)).toHaveLength(6); // 390 px: room for all
    const hours = (width: number) =>
      thinLabels({ ...frame, width }, hourly).map((l) => l.ms / 600_000);
    expect(hours(312)).toEqual([0, 2, 4]); // 240 px of plot
    expect(hours(252)).toEqual([0, 3]); // 180 px
    expect(hours(92)).toEqual([0]);
    expect(thinLabels(frame, [])).toEqual([]);
  });
});

describe('cloudBand', () => {
  const HOUR = 3_600_000;
  // Four hours over 390 px: 97.5 px an hour. 180 px high from y = 10.
  const fourHours: ChartFrame = { ...frame, endMs: 4 * HOUR };
  /** Two runs an hour: their lower and higher cover are the range. */
  const forecast = (perHour: ([number, number] | null)[], firstMs = 0): PlaceForecast => {
    const none = perHour.map(() => null);
    return {
      hours: perHour.map((_, k) => firstMs + k * HOUR),
      members: [0, 1].map((run) => perHour.map((pair) => pair?.[run] ?? null)),
      layers: { low: none, mid: none, high: none, rainMm: none, visibilityM: none, code: none },
      runAt: new Date(0),
      layersRunAt: new Date(0),
    };
  };

  it('puts 0% at the bottom of the plot, 50% in the middle and 100% at the top', () => {
    const { band, middle } = cloudBand(
      fourHours,
      forecast([
        [0, 0],
        [50, 50],
        [100, 100],
      ]),
    );
    expect(middle).toBe('M62,190 L159.5,100 L257,10');
    expect(band).toBe('M62,190 L159.5,100 L257,10 L257,10 L159.5,100 L62,190 Z');
  });

  it('spans the range of the runs', () => {
    const { band } = cloudBand(
      fourHours,
      forecast([
        [0, 100],
        [0, 50],
      ]),
    );
    expect(band).toBe('M62,10 L159.5,100 L159.5,190 L62,190 Z');
  });

  it('leaves a gap where the forecast has none', () => {
    const { band, middle } = cloudBand(fourHours, forecast([[0, 0], [0, 0], null, [0, 0], [0, 0]]));
    expect(middle).toBe('M62,190 L159.5,190 M354.5,190 L452,190');
    expect(band.match(/Z/g)).toHaveLength(2);
  });

  it('is empty when the window has no forecast, and keeps to the window', () => {
    expect(cloudBand(fourHours, forecast([[0, 0]], 5 * HOUR))).toEqual({ band: '', middle: '' });
    expect(cloudBand(fourHours, null)).toEqual({ band: '', middle: '' });
    const { middle } = cloudBand(
      fourHours,
      forecast(
        [
          [0, 0],
          [0, 0],
          [0, 0],
        ],
        3 * HOUR,
      ),
    );
    expect(middle).toBe('M354.5,190 L452,190');
  });
});
