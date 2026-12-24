import { describe, expect, it } from 'vitest';
import type { TrackPoint } from '../astro/track';
import {
  bestAlignment,
  closestApproach,
  CLOSENESS_DEG,
  heatWeight,
  parseCloseness,
  skySeparationDeg,
  summitsAround,
  directionAt,
  MOON_RADIUS_DEG,
} from './alignment';
import type { DaySummit, SeenSummit } from './types';

const T0 = Date.UTC(2026, 11, 23, 16, 0);
const MINUTE = 60_000;

function seen(id: number, azimuthDeg: number, altitudeDeg: number, heightM = 3000): SeenSummit {
  return {
    id,
    name: `Summit ${String(id)}`,
    latitude: 46,
    longitude: 7,
    heightM,
    distanceM: 50_000,
    azimuthDeg,
    altitudeDeg,
    visibility: 'visible',
  };
}

function day(id: number, weight: number, heightM: number): DaySummit {
  return {
    ...seen(id, 100, 1, heightM),
    approach: { time: new Date(T0), separationDeg: 1 },
    weight,
  };
}

/** The Moon moving 0.25° of azimuth a minute at a constant altitude, one sample a minute. */
function track(minutes: number, altitudeDeg: number): TrackPoint[] {
  return Array.from({ length: minutes + 1 }, (_, k) => ({
    time: new Date(T0 + k * MINUTE),
    azimuthDeg: 0.25 * k,
    altitudeDeg,
  }));
}

describe('skySeparationDeg', () => {
  it('is symmetric and wraps azimuth', () => {
    const a = { azimuthDeg: 359, altitudeDeg: 0 };
    const b = { azimuthDeg: 1, altitudeDeg: 0 };
    expect(skySeparationDeg(a, b)).toBeCloseTo(2, 9);
    expect(skySeparationDeg(b, a)).toBeCloseTo(2, 9);
  });

  it('measures from the zenith whatever the azimuth', () => {
    expect(
      skySeparationDeg({ azimuthDeg: 0, altitudeDeg: 90 }, { azimuthDeg: 217, altitudeDeg: 80 }),
    ).toBeCloseTo(10, 9);
  });
});

describe('heatWeight', () => {
  it.each([
    [0, 3, 1],
    [3, 3, 0.5],
    [6, 3, 0],
    [9, 3, 0],
    [1, 1, 0.5],
    [2, 1, 0],
  ])('separation %f° with closeness %f° weighs %f', (separation, around, weight) => {
    expect(heatWeight(separation, around)).toBeCloseTo(weight, 12);
  });

  it('offers three closeness settings', () => {
    expect(CLOSENESS_DEG).toEqual({ close: 1, around: 3, nearby: 6 });
  });
});

describe('closestApproach', () => {
  it('finds a pass between samples', () => {
    const target = { azimuthDeg: 0.25 * 30.4, altitudeDeg: 2 };
    const { time, separationDeg } = closestApproach(track(60, 1), target);
    expect(separationDeg).toBeCloseTo(1, 2);
    expect(Math.abs(time.getTime() - (T0 + 30.4 * MINUTE))).toBeLessThan(30_000);
  });

  it('at the end of the track, returns the last sample (no extrapolation)', () => {
    const target = { azimuthDeg: 40, altitudeDeg: 1 };
    const points = track(60, 1);
    const { time, separationDeg } = closestApproach(points, target);
    expect(time.getTime()).toBe(T0 + 60 * MINUTE);
    const last = points.at(-1);
    if (!last) throw new Error('empty track');
    // 25° of azimuth at 1° up: a hair under 25° on the sky.
    expect(separationDeg).toBeCloseTo(skySeparationDeg(last, target), 12);
    expect(separationDeg).toBeCloseTo(25, 2);
  });

  it('in front only: from where the rising Moon comes out from behind the target', () => {
    // Rising on a slant: its nearest pass to (1°, 1°) is at (1.5°, 0.5°), below it: behind.
    const points = Array.from({ length: 41 }, (_, k) => ({
      time: new Date(T0 + k * MINUTE),
      azimuthDeg: 0.1 * k,
      altitudeDeg: -1 + 0.1 * k,
    }));
    const target = { azimuthDeg: 1, altitudeDeg: 1 };
    expect(closestApproach(points, target).time.getTime()).toBeCloseTo(T0 + 15 * MINUTE, -4);
    // In front from 0.8° up (not lower than 1° by more than half the Moon): 18 minutes in.
    const { time, separationDeg } = closestApproach(points, target, true);
    expect(time.getTime()).toBe(T0 + 18 * MINUTE);
    expect(separationDeg).toBeCloseTo(skySeparationDeg(points[18] ?? target, target), 12);
    const never = closestApproach(points, { azimuthDeg: 1, altitudeDeg: 5 }, true);
    expect(never.separationDeg).toBe(Infinity);
  });

  it('rejects an empty track', () => {
    expect(() => closestApproach([], { azimuthDeg: 0, altitudeDeg: 0 })).toThrow(RangeError);
  });
});

describe('summitsAround', () => {
  it('keeps the summits within the closeness, nearest first, then the highest', () => {
    const moon = { azimuthDeg: 100, altitudeDeg: 2 };
    const near = seen(1, 100, 1); // 1° away
    const tieLow = seen(2, 100, 4, 2000); // 2° away, but the Moon is 2° below it: hidden
    const tieHigh = seen(3, 100, 0, 4000); // 2° away
    const far = seen(4, 110, 2); // ~10° away
    expect(summitsAround(moon, [far, tieLow, near, tieHigh], 3).map((s) => s.id)).toEqual([1, 3]);
    expect(summitsAround(moon, [far, tieLow, near, tieHigh], 1).map((s) => s.id)).toEqual([1]);
  });

  it('puts the highest first among summits as far from the Moon', () => {
    const [low, high] = [seen(1, 99, 2, 2000), seen(2, 101, 2, 4000)];
    const moon = { azimuthDeg: 100, altitudeDeg: 2 };
    expect(summitsAround(moon, [low, high], 3).map((s) => s.id)).toEqual([2, 1]);
  });
});

describe('summitsAround and the mountain', () => {
  it('leaves out a summit the Moon is lower than by more than half its width', () => {
    const summit = seen(1, 100, 3);
    expect(
      summitsAround({ azimuthDeg: 100, altitudeDeg: 3 - MOON_RADIUS_DEG }, [summit], 3),
    ).toEqual([summit]);
    expect(summitsAround({ azimuthDeg: 100, altitudeDeg: 2.7 }, [summit], 3)).toEqual([]);
    expect(summitsAround({ azimuthDeg: 102, altitudeDeg: 3 }, [summit], 3)).toEqual([summit]);
  });
});

describe('directionAt', () => {
  it("is the Moon's direction at an instant, between the samples around it", () => {
    const track = [
      { time: new Date(T0), azimuthDeg: 359, altitudeDeg: 10 },
      { time: new Date(T0 + MINUTE), azimuthDeg: 1, altitudeDeg: 12 },
    ];
    const half = directionAt(track, new Date(T0 + MINUTE / 2));
    expect(half.altitudeDeg).toBeCloseTo(11, 9);
    expect(normalize(half.azimuthDeg)).toBeCloseTo(0, 9);
    expect(directionAt(track, new Date(T0 - MINUTE)).altitudeDeg).toBe(10);
    expect(directionAt(track, new Date(T0 + 2 * MINUTE)).altitudeDeg).toBe(12);
  });
});

const normalize = (deg: number) => (((deg % 360) + 540) % 360) - 180;

describe('bestAlignment', () => {
  it('takes the heaviest; ties go to the highest summit', () => {
    expect(bestAlignment([day(1, 0.5, 3000), day(2, 0.8, 2000), day(3, 0.8, 4000)])?.id).toBe(3);
  });

  it('is null when nothing lines up', () => {
    expect(bestAlignment([day(1, 0, 3000)])).toBeNull();
    expect(bestAlignment([])).toBeNull();
  });

  it('leaves out those already past, to the minute', () => {
    const at = (summit: DaySummit, minutes: number): DaySummit => ({
      ...summit,
      approach: { ...summit.approach, time: new Date(T0 + minutes * MINUTE) },
    });
    const early = at(day(1, 0.9, 3000), 10);
    const late = at(day(2, 0.4, 3000), 90);
    expect(bestAlignment([early, late], new Date(T0))?.id).toBe(1);
    // The arrow's time is rounded to the minute: at that minute it still counts.
    expect(bestAlignment([early, late], new Date(T0 + 10.4 * MINUTE))?.id).toBe(1);
    expect(bestAlignment([early, late], new Date(T0 + 11 * MINUTE))?.id).toBe(2);
    expect(bestAlignment([early, late], new Date(T0 + 120 * MINUTE))).toBeNull();
  });
});

describe('parseCloseness', () => {
  it('reads a stored setting back', () => {
    expect(parseCloseness('close')).toBe('close');
    expect(parseCloseness('nearby')).toBe('nearby');
  });

  it("falls back to 'around' for nothing stored or an unknown value", () => {
    expect(parseCloseness(null)).toBe('around');
    expect(parseCloseness('far')).toBe('around');
    expect(parseCloseness('toString')).toBe('around');
  });
});
