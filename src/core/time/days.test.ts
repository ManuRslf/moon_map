import { describe, expect, it } from 'vitest';
import { dayNumber, hourMarks, onDay, roundToMinutes } from './days';

const PARIS = 'Europe/Paris';
const at = (iso: string) => new Date(iso);

describe('dayNumber', () => {
  it('counts local dates from 1 January 1970', () => {
    expect(dayNumber(at('1970-01-01T12:00:00Z'), 'UTC')).toBe(0);
    expect(dayNumber(at('1969-12-31T12:00:00Z'), 'UTC')).toBe(-1);
    expect(dayNumber(at('2026-12-27T12:00:00Z'), 'UTC')).toBe(20814);
  });

  it('turns at local midnight, not at midnight UTC', () => {
    const before = dayNumber(at('2026-12-27T22:59:00Z'), PARIS);
    expect(dayNumber(at('2026-12-27T23:00:00Z'), PARIS)).toBe(before + 1);
    expect(dayNumber(at('2026-12-27T12:00:00Z'), 'Pacific/Auckland')).toBe(before + 1);
  });
});

describe('onDay', () => {
  it('gives the same clock on another date, across a change of the clocks', () => {
    const day = dayNumber(at('2026-03-28T20:30:00Z'), PARIS);
    const clock = { hour: 21, minute: 30 };
    expect(onDay(day, clock, PARIS)).toEqual(at('2026-03-28T20:30:00Z'));
    expect(onDay(day + 1, clock, PARIS)).toEqual(at('2026-03-29T19:30:00Z'));
  });

  it('moves a skipped time forward, for that day only', () => {
    const day = dayNumber(at('2026-03-29T12:00:00Z'), PARIS);
    const clock = { hour: 2, minute: 30 };
    expect(onDay(day, clock, PARIS)).toEqual(at('2026-03-29T01:30:00Z')); // 03:30
    expect(onDay(day + 1, clock, PARIS)).toEqual(at('2026-03-30T00:30:00Z')); // 02:30 again
  });

  it('is the inverse of dayNumber, also long ago', () => {
    for (const day of [-719_000, -40_000, 0, 20_814, 2_900_000]) {
      expect(dayNumber(onDay(day, { hour: 12, minute: 0 }, PARIS), PARIS)).toBe(day);
    }
  });
});

describe('hourMarks', () => {
  const hours = (from: string, to: string, timeZone: string) =>
    hourMarks(at(from), at(to), timeZone).map(({ hour, ms }) => [
      hour,
      new Date(ms).toISOString().slice(11, 16),
    ]);

  it('lists the whole local hours in between, and not the start of the window', () => {
    expect(hours('2026-12-27T20:20:00Z', '2026-12-27T23:20:00Z', PARIS)).toEqual([
      [22, '21:00'],
      [23, '22:00'],
      [0, '23:00'],
    ]);
  });

  it('follows zones that are not whole hours from UTC', () => {
    expect(hours('2026-12-27T00:00:00Z', '2026-12-27T02:00:00Z', 'Asia/Kolkata')).toEqual([
      [6, '00:30'],
      [7, '01:30'],
    ]);
  });

  it('skips the hour the clocks skip, and repeats the one they repeat', () => {
    expect(hours('2026-03-28T23:30:00Z', '2026-03-29T02:30:00Z', PARIS).map(([h]) => h)).toEqual([
      1, 3, 4,
    ]);
    expect(hours('2026-10-24T23:30:00Z', '2026-10-25T02:30:00Z', PARIS).map(([h]) => h)).toEqual([
      2, 2, 3,
    ]);
  });
});

describe('roundToMinutes', () => {
  it('lands on whole steps of the local clock', () => {
    expect(roundToMinutes(at('2026-12-27T20:02:29Z').getTime(), 5, PARIS)).toBe(
      at('2026-12-27T20:00:00Z').getTime(),
    );
    expect(roundToMinutes(at('2026-12-27T20:02:31Z').getTime(), 5, PARIS)).toBe(
      at('2026-12-27T20:05:00Z').getTime(),
    );
  });

  it('counts from the local clock where the zone is minutes and seconds away from UTC', () => {
    // Paris mean time until 1911: 9 minutes and 21 seconds ahead.
    const ms = roundToMinutes(at('1900-01-01T12:00:00Z').getTime(), 5, PARIS);
    expect(Math.abs(ms + (9 * 60 + 21) * 1000) % 300_000).toBe(0);
  });
});
