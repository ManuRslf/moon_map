import { describe, expect, it } from 'vitest';
import { tickBetween } from './tickBetween';

const tick = (from: string, to: string, zone = 'Europe/Paris') =>
  tickBetween(new Date(from), new Date(to), zone);

describe('tickBetween', () => {
  it('ticks on another day, at the same clock time or at its sunset', () => {
    expect(tick('2026-12-28T16:01:00Z', '2026-12-29T16:02:00Z')).toBe('day');
    expect(tick('2026-03-28T12:00:00Z', '2026-03-29T11:00:00Z')).toBe('day');
    expect(tick('2026-12-28T16:01:00Z', '2026-12-21T15:57:00Z')).toBe('day');
  });

  it('ticks at each quarter, and stronger at the hour, both ways', () => {
    expect(tick('2026-12-28T16:10:00Z', '2026-12-28T16:15:00Z')).toBe('quarter');
    expect(tick('2026-12-28T16:55:00Z', '2026-12-28T17:00:00Z')).toBe('hour');
    expect(tick('2026-12-28T17:00:00Z', '2026-12-28T16:55:00Z')).toBe('hour');
    expect(tick('2026-12-28T16:16:00Z', '2026-12-28T16:20:00Z')).toBeNull();
  });

  it('hears the hours of the place, also where they are half an hour off', () => {
    expect(tick('2026-12-28T16:25:00Z', '2026-12-28T16:30:00Z', 'Asia/Kolkata')).toBe('hour');
  });

  it('is an hour, not a day, past midnight', () => {
    expect(tick('2026-12-28T22:55:00Z', '2026-12-28T23:00:00Z')).toBe('hour');
  });
});
