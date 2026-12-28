import { describe, expect, it, vi } from 'vitest';
import { moonPosition } from '../../core/astro/moon';
import { altitudeY, createAltitudes } from './altitudes';

const NICE = { latitude: 43.7, longitude: 7.262, elevationM: 10 };
const NOON = Date.parse('2026-12-28T12:00:00Z');

describe('createAltitudes', () => {
  it('stays on the true curve between the moments worked out', () => {
    const moon = (ms: number) =>
      moonPosition(NICE, new Date(ms), { refraction: false }).altitudeDeg;
    const at = createAltitudes(moon);
    for (let minutes = 0; minutes < 24 * 60; minutes += 7) {
      const ms = NOON + minutes * 60_000;
      expect(Math.abs(at(ms) - moon(ms))).toBeLessThan(0.05);
    }
  });

  it('works out each moment once', () => {
    const work = vi.fn((ms: number) => ms / 1e12);
    const at = createAltitudes(work);
    at(NOON + 60_000);
    const calls = work.mock.calls.length;
    at(NOON + 120_000);
    expect(work).toHaveBeenCalledTimes(calls);
  });
});

describe('altitudeY', () => {
  it('is on the horizon at 0°, higher above it, and never out of its room', () => {
    expect(altitudeY(0)).toBe(0);
    expect(altitudeY(20)).toBeLessThan(altitudeY(10));
    expect(altitudeY(90)).toBeGreaterThan(-60);
    expect(altitudeY(-90)).toBeLessThan(20);
    expect(altitudeY(-10)).toBeGreaterThan(0);
  });
});
