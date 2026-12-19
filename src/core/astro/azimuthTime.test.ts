import { describe, expect, it } from 'vitest';
import { turnBetween } from '../geo/angles';
import type { Observer } from '../types';
import { timeAtAzimuth } from './azimuthTime';
import { moonPosition } from './moon';
import { moonTrack, type TrackPoint } from './track';

const HOUR = 3_600_000;
const GENEVA: Observer = { latitude: 46.2096, longitude: 6.1503, elevationM: 375 };
const SINGAPORE: Observer = { latitude: 1.3521, longitude: 103.8198, elevationM: 15 };
const EVENING = new Date('2026-12-23T20:00:00Z');

/** Each observer's path over every day these tests visit: computing it anew at each step is slow. */
const longTracks = new Map<Observer, TrackPoint[]>();
function longTrack(observer: Observer): TrackPoint[] {
  let track = longTracks.get(observer);
  if (!track) {
    const at = (hours: number) => new Date(EVENING.getTime() + hours * HOUR);
    track = moonTrack(observer, at(-3 * 24), at(17 * 24), 10, { refraction: true });
    longTracks.set(observer, track);
  }
  return track;
}

/** The Moon's path 13 hours either side of `near`, as the map asks for it. */
const trackAround = (observer: Observer, near: Date) =>
  longTrack(observer).filter(
    (point) => Math.abs(point.time.getTime() - near.getTime()) <= 13 * HOUR,
  );
const angularSeparation = (a: number, b: number) => Math.abs(turnBetween(a, b));
const azimuthAt = (observer: Observer, time: Date) =>
  moonPosition(observer, time, { refraction: true }).azimuthDeg;
/** One small move of the pointer, 5° further round. */
const step = (observer: Observer, azimuthDeg: number, near: Date) =>
  timeAtAzimuth(trackAround(observer, near), azimuthDeg, near, 5) ?? near;

describe('timeAtAzimuth', () => {
  it('finds when the Moon lies in any direction, to half a degree, within half a turn', () => {
    const track = trackAround(GENEVA, EVENING);
    for (let azimuth = 0; azimuth < 360; azimuth += 10) {
      const time = timeAtAzimuth(track, azimuth, EVENING, 180) ?? new Date(0);
      expect(angularSeparation(azimuthAt(GENEVA, time), azimuth)).toBeLessThan(0.5);
      expect(Math.abs(time.getTime() - EVENING.getTime())).toBeLessThanOrEqual(13 * HOUR);
      expect(time.getTime() % 60_000).toBe(0);
    }
  });

  it('stays put when the Moon is already there', () => {
    const time = step(GENEVA, azimuthAt(GENEVA, EVENING), EVENING);
    expect(time).toEqual(EVENING);
  });

  it('turning it round and round moves time on, about a day a turn', () => {
    let time = EVENING;
    const start = azimuthAt(GENEVA, time);
    for (let turned = 5; turned <= 3 * 360; turned += 5) {
      const next = step(GENEVA, (start + turned) % 360, time);
      expect(next.getTime()).toBeGreaterThan(time.getTime());
      time = next;
    }
    const days = (time.getTime() - EVENING.getTime()) / (24 * HOUR);
    expect(Math.abs(days - 3)).toBeLessThan(3 / 24);
  });

  it('turning it back goes back', () => {
    let time = EVENING;
    const start = azimuthAt(GENEVA, time);
    for (let turned = 5; turned <= 360; turned += 5) {
      const next = step(GENEVA, (start - turned + 720) % 360, time);
      expect(next.getTime()).toBeLessThan(time.getTime());
      time = next;
    }
  });

  it.each([
    ['Singapore', SINGAPORE],
    ['Nairobi', { latitude: -1.2921, longitude: 36.8219, elevationM: 1795 }],
    ['Bogotá', { latitude: 4.711, longitude: -74.0721, elevationM: 2640 }],
  ])('in the tropics, where the Moon skips directions, never leaps: %s', (_, observer) => {
    // Over a fortnight the Moon's highest point moves from one side of the zenith to the other.
    for (let day = 0; day < 14; day++) {
      for (const way of [5, -5]) {
        let time = new Date(EVENING.getTime() + day * 24 * HOUR);
        const start = azimuthAt(observer, time);
        let most = 0;
        for (let turned = way; Math.abs(turned) <= 360; turned += way) {
          const next = step(observer, (start + turned + 360) % 360, time);
          most = Math.max(most, Math.abs(next.getTime() - time.getTime()));
          time = next;
        }
        expect(most).toBeLessThanOrEqual(6 * HOUR);
      }
    }
  });

  it('stays put, with no time to offer, in a direction the Moon never takes', () => {
    // In December's full Moon week it stays in Singapore's northern sky all day.
    expect(timeAtAzimuth(trackAround(SINGAPORE, EVENING), 180, EVENING, 5)).toBeNull();
  });

  it('follows a pointer flung across the place to the other side', () => {
    const across = (azimuthAt(GENEVA, EVENING) + 180) % 360;
    const track = trackAround(GENEVA, EVENING);
    const time = timeAtAzimuth(track, across, EVENING, 180) ?? EVENING;
    expect(angularSeparation(azimuthAt(GENEVA, time), across)).toBeLessThan(0.5);
  });

  it('copes with a Moon that keeps its direction for a while: the nearest such moment', () => {
    const at = (minutes: number) => new Date(EVENING.getTime() + minutes * 60_000);
    const path = [90, 90, 90, 100].map((azimuthDeg, k) => ({
      time: at(10 * k),
      azimuthDeg,
      altitudeDeg: 20,
    }));
    expect(timeAtAzimuth(path, 90, at(12), 5)).toEqual(at(10));
    expect(timeAtAzimuth(path, 95, at(0), 5)).toEqual(at(25));
    expect(timeAtAzimuth(path, 80, at(19), 5)).toBeNull();
  });

  it('refuses an empty path', () => {
    expect(() => timeAtAzimuth([], 10, EVENING, 5)).toThrow(RangeError);
  });
});
