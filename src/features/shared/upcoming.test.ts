import { describe, expect, it, vi } from 'vitest';
import { moonEventsBetween, nextRiseAndSet, type MoonEvent } from '../../core/astro/moonEvents';
import { localDayBounds } from '../../core/time/zone';
import { PARIS, TROMSO } from './testing/skyAt';
import { createUpcoming } from './upcoming';

const options = { refraction: true };

function setup(observer = PARIS, zone = 'Europe/Paris') {
  const search = vi.fn(nextRiseAndSet);
  const upcoming = createUpcoming(search);
  const at = (iso: string) => {
    const instant = new Date(iso);
    const { start, end } = localDayBounds(instant, zone);
    const day = {
      start,
      end,
      events: moonEventsBetween(observer, start, end, options).events,
    };
    return upcoming(observer, instant, true, day);
  };
  return { search, at, fresh: (iso: string) => nextRiseAndSet(observer, new Date(iso), options) };
}

/** Searched from another instant, the same event may come out some milliseconds apart. */
function expectSame(got: readonly MoonEvent[], wanted: readonly MoonEvent[], when: string) {
  expect(
    got.map((e) => e.kind),
    when,
  ).toEqual(wanted.map((e) => e.kind));
  got.forEach(({ time }, i) => {
    const apart = Math.abs(time.getTime() - (wanted[i]?.time.getTime() ?? 0));
    expect(apart, when).toBeLessThan(1000);
  });
}

// Paris, 23 Dec 2026: the Moon sets at 07:26 UTC and rises at 14:56 UTC.
describe('createUpcoming', () => {
  it('searches once for a whole drag of the slider, there and back, between two events', () => {
    const { search, at, fresh } = setup();
    const steps = ['13:00', '14:30', '12:00', '08:00', '10:00', '07:40'];
    for (const clock of steps) {
      const iso = `2026-12-23T${clock}:00Z`;
      expectSame(at(iso), fresh(iso), clock);
    }
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('gives the same answer as a search on both sides of an event, and across days', () => {
    const { at, fresh } = setup();
    for (const iso of [
      '2026-12-23T15:10:00Z',
      '2026-12-23T14:40:00Z',
      '2026-12-23T07:20:00Z',
      '2026-12-22T20:00:00Z',
      '2026-12-24T03:00:00Z',
      '2026-12-23T23:30:00Z',
    ]) {
      expectSame(at(iso), fresh(iso), iso);
    }
  });

  it('searches again where one of the two is more than two days away', () => {
    const { at, fresh } = setup(TROMSO, 'Europe/Oslo');
    for (const iso of ['2027-01-19T12:00:00Z', '2027-01-19T06:00:00Z', '2027-01-23T12:00:00Z']) {
      expectSame(at(iso), fresh(iso), iso);
    }
  });
});
