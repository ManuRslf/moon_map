import { Atmosphere, Body, HourAngle, Observer as AstroObserver } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { rtsFixtures, type RtsFixture } from './fixtures';
import { moonPosition } from './moon';
import { moonEventsBetween, nextRiseAndSet } from './moonEvents';

const MINUTE = 60_000;
const EDGE_MARGIN = 5 * MINUTE;
/** Horizons prints RTS events on its 1-minute step grid. */
const HORIZONS_RESOLUTION_S = 60;

function observerOf(f: RtsFixture) {
  return { latitude: f.latitude, longitude: f.longitude, elevationM: f.elevationM };
}

/** Seconds of time equivalent to a 1′ altitude error at `t` (from the Moon's altitude rate). */
function oneArcminuteInSeconds(f: RtsFixture, t: Date): number {
  const obs = observerOf(f);
  const before = moonPosition(obs, new Date(t.getTime() - 30_000), { refraction: true });
  const after = moonPosition(obs, new Date(t.getTime() + 30_000), { refraction: true });
  const degPerSecond = Math.abs(after.altitudeDeg - before.altitudeDeg) / 60;
  return 1 / 60 / degPerSecond;
}

/**
 * Definition difference, not an error: astronomy-engine scales its 34′ horizon refraction by
 * standard-atmosphere density at the observer's elevation (thinner air → less refraction), while
 * Horizons' GEO horizon assumes sea-level air. For high sites the library's Moon rises later and
 * sets earlier by (34′ × (1 − density)) / altitude-rate. Shift the Horizons time by that amount so
 * both sides use the same definition; the tolerance itself is unchanged. ≈ 0 at sea level.
 */
function refractionDefinitionShiftS(f: RtsFixture, kind: 'rise' | 'set', t: Date): number {
  const lostRefractionArcmin = 34 * (1 - Atmosphere(f.elevationM).density);
  const seconds = lostRefractionArcmin * oneArcminuteInSeconds(f, t);
  return kind === 'rise' ? seconds : -seconds;
}

/** Upper (hour angle ≈ 0) vs lower (≈ 12 h) meridian transit, per astronomy-engine. */
function isUpperTransit(f: RtsFixture, t: Date): boolean {
  const ha = HourAngle(Body.Moon, t, new AstroObserver(f.latitude, f.longitude, f.elevationM));
  return ha < 1 || ha > 23;
}

function awayFromEdges(f: RtsFixture, t: Date): boolean {
  return (
    t.getTime() - Date.parse(f.windowStartUtc) > EDGE_MARGIN &&
    Date.parse(f.windowEndUtc) - t.getTime() > EDGE_MARGIN
  );
}

describe('moonEventsBetween vs JPL Horizons', () => {
  it.each(rtsFixtures.map((f) => [f.id, f] as const))(
    'finds every Horizons rise/set/upper transit — %s',
    (_, f) => {
      const result = moonEventsBetween(
        observerOf(f),
        new Date(f.windowStartUtc),
        new Date(f.windowEndUtc),
        { refraction: true },
      );
      for (const expected of f.events) {
        const t = new Date(expected.utc);
        if (!awayFromEdges(f, t)) continue;
        if (expected.kind === 'transit' && !isUpperTransit(f, t)) continue;
        const toleranceS =
          expected.kind === 'transit'
            ? HORIZONS_RESOLUTION_S + 10 // 1′ of RA ≈ 4 s of time; 10 s is generous.
            : HORIZONS_RESOLUTION_S + oneArcminuteInSeconds(f, t);
        const expectedMs =
          t.getTime() +
          (expected.kind === 'transit'
            ? 0
            : refractionDefinitionShiftS(f, expected.kind, t) * 1000);
        const match = result.events.find(
          (e) =>
            e.kind === expected.kind &&
            Math.abs(e.time.getTime() - expectedMs) / 1000 <= toleranceS,
        );
        expect(
          match,
          `${expected.kind} at ${expected.utc} (±${toleranceS.toFixed(0)} s)`,
        ).toBeDefined();
      }
    },
  );

  it.each(rtsFixtures.map((f) => [f.id, f] as const))(
    'reports no rise/set that Horizons does not have — %s',
    (_, f) => {
      const result = moonEventsBetween(
        observerOf(f),
        new Date(f.windowStartUtc),
        new Date(f.windowEndUtc),
        { refraction: true },
      );
      for (const event of result.events) {
        if (event.kind === 'transit' || !awayFromEdges(f, event.time)) continue;
        const match = f.events.find(
          (e) =>
            e.kind === event.kind &&
            Math.abs(Date.parse(e.utc) - event.time.getTime()) <= 3 * MINUTE,
        );
        expect(match, `${event.kind} at ${event.time.toISOString()}`).toBeDefined();
      }
    },
  );

  it('reports up-all-day and down-all-day at Tromsø, normal elsewhere', () => {
    const statusOf = (id: string) => {
      const f = rtsFixtures.find((x) => x.id === id);
      if (!f) throw new Error(`missing fixture ${id}`);
      return moonEventsBetween(
        observerOf(f),
        new Date(f.windowStartUtc),
        new Date(f.windowEndUtc),
        {
          refraction: true,
        },
      ).status;
    };
    expect(statusOf('tromso-up')).toBe('up-all-day');
    expect(statusOf('tromso-down')).toBe('down-all-day');
    expect(statusOf('tromso-low')).toBe('normal');
    expect(statusOf('paris')).toBe('normal');
  });
});

describe('moonEventsBetween behaviour', () => {
  const paris = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
  const start = new Date('2026-12-23T00:00:00Z');
  const end = new Date('2026-12-25T00:00:00Z');

  it('returns events sorted by time, all inside [start, end)', () => {
    const { events } = moonEventsBetween(paris, start, end, { refraction: true });
    expect(events.length).toBeGreaterThan(0);
    for (let i = 0; i < events.length; i++) {
      const t = events[i]?.time.getTime() ?? Number.NaN;
      expect(t).toBeGreaterThanOrEqual(start.getTime());
      expect(t).toBeLessThan(end.getTime());
      if (i > 0) expect(t).toBeGreaterThanOrEqual(events[i - 1]?.time.getTime() ?? Infinity);
    }
  });

  it('returns several events of the same kind when the window holds them', () => {
    const { events } = moonEventsBetween(paris, start, end, { refraction: true });
    expect(events.filter((e) => e.kind === 'rise')).toHaveLength(2);
    expect(events.filter((e) => e.kind === 'set')).toHaveLength(2);
  });

  it('gives each event the Moon azimuth/altitude at that moment', () => {
    const { events } = moonEventsBetween(paris, start, end, { refraction: false });
    for (const e of events) {
      const p = moonPosition(paris, e.time, { refraction: false });
      expect(e.azimuthDeg).toBeCloseTo(p.azimuthDeg, 9);
      expect(e.altitudeDeg).toBeCloseTo(p.altitudeDeg, 9);
    }
  });

  it('returns no events for an empty window', () => {
    expect(moonEventsBetween(paris, start, start, { refraction: true }).events).toEqual([]);
  });
});

describe('nextRiseAndSet', () => {
  const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
  const options = { refraction: true };
  const HOUR = 60 * MINUTE;

  it('is the first rise and the first set still to come, soonest first', () => {
    // moonEventsBetween is checked against Horizons above: the same events, whatever the start.
    const start = Date.parse('2026-12-23T00:00:00Z');
    for (let hour = 0; hour < 48; hour += 5) {
      const from = new Date(start + hour * HOUR);
      const { events } = moonEventsBetween(
        PARIS,
        from,
        new Date(from.getTime() + 48 * HOUR),
        options,
      );
      const first = (kind: 'rise' | 'set') => events.find((e) => e.kind === kind);
      const expected = [first('rise'), first('set')].flatMap((e) => e ?? []);
      expected.sort((a, b) => a.time.getTime() - b.time.getTime());
      const next = nextRiseAndSet(PARIS, from, options);
      expect(next.map((e) => e.kind)).toEqual(expected.map((e) => e.kind));
      for (const [k, event] of next.entries()) {
        const same = expected[k];
        if (!same) throw new Error('missing event');
        expect(Math.abs(event.time.getTime() - same.time.getTime())).toBeLessThan(1000);
        expect(event.azimuthDeg).toBeCloseTo(same.azimuthDeg, 2);
      }
    }
  });

  it('never gives one that has passed', () => {
    // Paris, 23 December 2026: set 07:26 UTC, rise 14:56 UTC; at 20:00 both are behind.
    const evening = new Date('2026-12-23T20:00:00Z');
    const next = nextRiseAndSet(PARIS, evening, options);
    expect(next.map((e) => e.kind)).toEqual(['set', 'rise']);
    for (const { time } of next) expect(time.getTime()).toBeGreaterThan(evening.getTime());
  });

  it('is empty when the Moon neither rises nor sets within two days', () => {
    const tromso = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };
    expect(nextRiseAndSet(tromso, new Date('2027-01-19T12:00:00Z'), options)).toEqual([]);
  });
});
