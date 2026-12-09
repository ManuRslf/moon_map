import { describe, expect, it } from 'vitest';
import { adjacentWindowInstant, localTicks, timeWindow, type TimeSpan } from './window';
import { instantToWallTime } from './zone';

const PARIS = 'Europe/Paris';
const d = (iso: string) => new Date(iso);
const iso = (date: Date) => date.toISOString().replace('.000Z', 'Z');
const windowIso = (w: { start: Date; end: Date }) => [iso(w.start), iso(w.end)];
const localHour = (instant: Date, tz = PARIS) => instantToWallTime(instant, tz).hour;
const MINUTE = 60_000;

describe('timeWindow', () => {
  it('day window is local midnight to midnight', () => {
    expect(windowIso(timeWindow(d('2026-03-28T12:00:00Z'), '1d', PARIS))).toEqual([
      '2026-03-27T23:00:00Z',
      '2026-03-28T23:00:00Z',
    ]);
  });

  it('spring-forward day lasts 23 hours', () => {
    expect(windowIso(timeWindow(d('2026-03-29T12:00:00Z'), '1d', PARIS))).toEqual([
      '2026-03-28T23:00:00Z',
      '2026-03-29T22:00:00Z',
    ]);
  });

  it('fall-back day lasts 25 hours', () => {
    expect(windowIso(timeWindow(d('2026-10-25T12:00:00Z'), '1d', PARIS))).toEqual([
      '2026-10-24T22:00:00Z',
      '2026-10-25T23:00:00Z',
    ]);
  });

  it('6-hour blocks follow the local clock', () => {
    expect(windowIso(timeWindow(d('2026-03-28T17:30:00Z'), '6h', PARIS))).toEqual([
      '2026-03-28T17:00:00Z',
      '2026-03-28T23:00:00Z',
    ]);
    // 00:00–06:00 on the spring-forward day is 5 hours long.
    expect(windowIso(timeWindow(d('2026-03-29T01:30:00Z'), '6h', PARIS))).toEqual([
      '2026-03-28T23:00:00Z',
      '2026-03-29T04:00:00Z',
    ]);
    // The instant exactly at a block boundary starts the next block.
    expect(windowIso(timeWindow(d('2026-03-28T05:00:00Z'), '6h', PARIS))).toEqual([
      '2026-03-28T05:00:00Z',
      '2026-03-28T11:00:00Z',
    ]);
  });

  it('week runs Monday to Monday', () => {
    expect(windowIso(timeWindow(d('2026-12-10T12:00:00Z'), '7d', PARIS))).toEqual([
      '2026-12-06T23:00:00Z',
      '2026-12-13T23:00:00Z',
    ]);
    // Monday 00:00 starts its own week; Sunday 23:59 still belongs to the previous one.
    expect(iso(timeWindow(d('2026-12-06T23:00:00Z'), '7d', PARIS).start)).toBe(
      '2026-12-06T23:00:00Z',
    );
    expect(iso(timeWindow(d('2026-12-06T22:59:00Z'), '7d', PARIS).start)).toBe(
      '2026-11-29T23:00:00Z',
    );
    // A week containing the spring-forward day is 167 hours long.
    const dst = timeWindow(d('2026-03-28T12:00:00Z'), '7d', PARIS);
    expect(windowIso(dst)).toEqual(['2026-03-22T23:00:00Z', '2026-03-29T22:00:00Z']);
  });

  it('Pacific/Auckland day', () => {
    expect(windowIso(timeWindow(d('2026-12-09T03:00:00Z'), '1d', 'Pacific/Auckland'))).toEqual([
      '2026-12-08T11:00:00Z',
      '2026-12-09T11:00:00Z',
    ]);
  });
});

describe('a zone whose clocks skip midnight (America/Santiago, 2026-09-06 starts at 01:00)', () => {
  const SANTIAGO = 'America/Santiago';

  it('windows start when the day starts', () => {
    expect(windowIso(timeWindow(d('2026-09-06T15:00:00Z'), '1d', SANTIAGO))).toEqual([
      '2026-09-06T04:00:00Z',
      '2026-09-07T03:00:00Z',
    ]);
    expect(windowIso(timeWindow(d('2026-09-06T06:00:00Z'), '6h', SANTIAGO))).toEqual([
      '2026-09-06T04:00:00Z',
      '2026-09-06T09:00:00Z',
    ]);
    expect(iso(timeWindow(d('2026-09-02T12:00:00Z'), '7d', SANTIAGO).end)).toBe(
      '2026-09-07T03:00:00Z',
    );
  });

  it('ticks start at 01:00 that day', () => {
    const day = timeWindow(d('2026-09-06T15:00:00Z'), '1d', SANTIAGO);
    const hours = localTicks(day.start, day.end, SANTIAGO, 6).map((t) => localHour(t, SANTIAGO));
    expect(hours).toEqual([1, 6, 12, 18]);
    const week = timeWindow(d('2026-09-02T12:00:00Z'), '7d', SANTIAGO);
    const daily = localTicks(week.start, week.end, SANTIAGO, 24);
    expect(daily.map((t) => localHour(t, SANTIAGO))).toEqual([0, 0, 0, 0, 0, 0, 1]);
  });

  it('a skipped wall time in the next day moves forward, staying in that day', () => {
    // 00:30 on Saturday → 00:30 Sunday does not exist → 01:30 Sunday.
    expect(iso(adjacentWindowInstant(d('2026-09-05T04:30:00Z'), '1d', 1, SANTIAGO))).toBe(
      '2026-09-06T04:30:00Z',
    );
  });
});

describe('adjacentWindowInstant', () => {
  it('keeps the local time', () => {
    // 21:30 CET on Saturday → 21:30 CEST on Sunday (only 23 hours later).
    expect(iso(adjacentWindowInstant(d('2026-03-28T20:30:00Z'), '1d', 1, PARIS))).toBe(
      '2026-03-29T19:30:00Z',
    );
    expect(iso(adjacentWindowInstant(d('2026-04-04T11:00:00Z'), '7d', -1, PARIS))).toBe(
      '2026-03-28T12:00:00Z',
    );
    expect(iso(adjacentWindowInstant(d('2026-03-28T17:30:00Z'), '6h', 1, PARIS))).toBe(
      '2026-03-28T23:30:00Z',
    );
  });

  it('lands in the neighbouring window from window edges', () => {
    const cases = [
      '2026-03-28T23:00:00Z', // a window start
      '2026-03-29T21:59:00Z', // last minute of the 23-hour day
      '2026-10-25T22:30:00Z', // 23:30 on the 25-hour day
      '2026-03-29T03:30:00Z', // 05:30 on the spring-forward day
      '2026-10-25T00:30:00Z', // 02:30 CEST, the first 02:30 of the 25-hour day
      '2026-10-25T01:30:00Z', // 02:30 CET, the second one
    ].map(d);
    const spans: TimeSpan[] = ['6h', '1d', '7d'];
    for (const span of spans) {
      for (const instant of cases) {
        const here = timeWindow(instant, span, PARIS);
        const next = timeWindow(adjacentWindowInstant(instant, span, 1, PARIS), span, PARIS);
        const previous = timeWindow(adjacentWindowInstant(instant, span, -1, PARIS), span, PARIS);
        expect(iso(next.start), `${span} next from ${iso(instant)}`).toBe(iso(here.end));
        expect(iso(previous.end), `${span} previous from ${iso(instant)}`).toBe(iso(here.start));
      }
    }
  });
});

describe('localTicks', () => {
  const springDay = timeWindow(d('2026-03-29T12:00:00Z'), '1d', PARIS);
  const fallDay = timeWindow(d('2026-10-25T12:00:00Z'), '1d', PARIS);

  it('every 3 hours on the spring-forward day', () => {
    const ticks = localTicks(springDay.start, springDay.end, PARIS, 3);
    expect(ticks.map((t) => localHour(t))).toEqual([0, 3, 6, 9, 12, 15, 18, 21]);
    expect(iso(ticks[0] ?? new Date(0))).toBe(iso(springDay.start));
  });

  it('every hour skips the missing hour and repeats the doubled one', () => {
    const spring = localTicks(springDay.start, springDay.end, PARIS, 1);
    expect(spring).toHaveLength(23);
    expect(spring.map((t) => localHour(t))).not.toContain(2);
    const fall = localTicks(fallDay.start, fallDay.end, PARIS, 1);
    expect(fall).toHaveLength(25);
    expect(fall.map((t) => localHour(t)).filter((h) => h === 2)).toHaveLength(2);
    // Strictly increasing, an hour apart.
    fall.slice(1).forEach((t, i) => {
      expect(t.getTime() - (fall[i]?.getTime() ?? 0)).toBe(60 * MINUTE);
    });
  });

  it('a tick hour the clocks skip has no tick (Athens jumps from 03:00 to 04:00)', () => {
    const ATHENS = 'Europe/Athens';
    const day = timeWindow(d('2026-03-29T12:00:00Z'), '1d', ATHENS);
    const hours = localTicks(day.start, day.end, ATHENS, 3).map((t) => localHour(t, ATHENS));
    expect(hours).toEqual([0, 6, 9, 12, 15, 18, 21]);
  });

  it('a half-hour clock change keeps ticks on the hour (Lord Howe Island)', () => {
    // 2026-10-04: 02:00 → 02:30, a 23.5-hour day; 02:00 resolves to 01:30 or 02:30 only.
    const LORD_HOWE = 'Australia/Lord_Howe';
    const day = timeWindow(d('2026-10-04T06:00:00Z'), '1d', LORD_HOWE);
    const ticks = localTicks(day.start, day.end, LORD_HOWE, 1);
    const walls = ticks.map((t) => instantToWallTime(t, LORD_HOWE));
    expect(walls.map((w) => w.hour)).toEqual([
      0,
      1,
      ...Array.from({ length: 21 }, (_, i) => i + 3),
    ]);
    expect(walls.every((w) => w.minute === 0)).toBe(true);
  });

  it('a 6-hour block gets its own hours, not the day start', () => {
    const block = timeWindow(d('2026-03-28T19:00:00Z'), '6h', PARIS); // 18:00–24:00 CET
    const hours = localTicks(block.start, block.end, PARIS, 1).map((t) => localHour(t));
    expect(hours).toEqual([18, 19, 20, 21, 22, 23]);
  });

  it('daily: midnights only, end excluded', () => {
    const week = timeWindow(d('2026-03-28T12:00:00Z'), '7d', PARIS);
    const ticks = localTicks(week.start, week.end, PARIS, 24);
    expect(ticks).toHaveLength(7);
    expect(ticks.map((t) => localHour(t))).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(ticks.map(iso)).not.toContain(iso(week.end));
  });
});
