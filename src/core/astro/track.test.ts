import { describe, expect, it } from 'vitest';
import { moonPosition } from './moon';
import { moonTrack } from './track';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const MINUTE = 60_000;
const start = new Date('2026-03-28T00:00:00Z');
const at = (minutes: number) => new Date(start.getTime() + minutes * MINUTE);
const minutesOf = (points: { time: Date }[]) =>
  points.map((p) => (p.time.getTime() - start.getTime()) / MINUTE);

describe('moonTrack', () => {
  it('samples every step and ends exactly at end', () => {
    const track = moonTrack(PARIS, start, at(60), 10, { refraction: true });
    expect(minutesOf(track)).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });

  it('adds end when the span is not a multiple of the step', () => {
    const track = moonTrack(PARIS, start, at(25), 10, { refraction: false });
    expect(minutesOf(track)).toEqual([0, 10, 20, 25]);
  });

  it('each point is moonPosition at its time', () => {
    for (const refraction of [true, false]) {
      for (const point of moonTrack(PARIS, start, at(180), 30, { refraction })) {
        const expected = moonPosition(PARIS, point.time, { refraction });
        expect(point.azimuthDeg).toBe(expected.azimuthDeg);
        expect(point.altitudeDeg).toBe(expected.altitudeDeg);
      }
    }
    const refracted = moonTrack(PARIS, start, at(180), 30, { refraction: true });
    const airless = moonTrack(PARIS, start, at(180), 30, { refraction: false });
    expect(refracted.map((p) => p.altitudeDeg)).not.toEqual(airless.map((p) => p.altitudeDeg));
  });

  it('start equal to end gives one point', () => {
    expect(minutesOf(moonTrack(PARIS, start, start, 10, { refraction: true }))).toEqual([0]);
  });

  it('rejects a bad step, a reversed window, and more than 5000 samples', () => {
    const options = { refraction: true };
    for (const step of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => moonTrack(PARIS, start, at(60), step, options)).toThrow(RangeError);
    }
    expect(() => moonTrack(PARIS, at(60), start, 10, options)).toThrow(RangeError);
    expect(() => moonTrack(PARIS, start, at(4 * 24 * 60), 1, options)).toThrow(RangeError);
    expect(moonTrack(PARIS, start, at(4999), 1, options)).toHaveLength(5000);
  });
});
