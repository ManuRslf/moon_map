import { describe, expect, it } from 'vitest';
import { turnBetween } from '../../core/geo/angles';
import { magneticDeclinationDeg } from '../../core/geo/declination';
import {
  COMPASS_TIMEOUT_MS,
  MOTION_DENIED,
  NO_COMPASS,
  startCompass,
  type CompassEnv,
  type CompassState,
} from './compassSensor';

const PLACE = { latitude: 46.2, longitude: 6.1 };
const NOW = new Date('2026-12-21T20:00:00Z');
const DECLINATION = magneticDeclinationDeg(PLACE, NOW);

function harness(requestPermission?: () => Promise<string>, screenAngleDeg = 0) {
  const target = new EventTarget();
  const timers = new Map<number, () => void>();
  let nextTimer = 1;
  const env: CompassEnv = {
    target,
    requestPermission,
    now: () => NOW,
    place: () => PLACE,
    screenAngleDeg: () => screenAngleDeg,
    setTimeout: (run) => {
      const id = nextTimer++;
      timers.set(id, run);
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id as number);
    },
  };
  const states: CompassState[] = [];
  const stop = startCompass(env, (state) => states.push(state));
  const send = (type: string, fields: Record<string, unknown>) =>
    target.dispatchEvent(Object.assign(new Event(type), fields));
  const runTimers = () => {
    for (const [id, run] of [...timers]) {
      timers.delete(id);
      run();
    }
  };
  return { states, stop, send, runTimers, timers, last: () => states.at(-1) };
}

const upright = { beta: 90, gamma: 0 };

function headingOf(state: CompassState | undefined): number {
  if (state?.status !== 'on') throw new Error(`no reading: ${JSON.stringify(state)}`);
  return state.reading.headingDeg;
}

describe('startCompass', () => {
  it('waits first', () => {
    expect(harness().states[0]).toEqual({ status: 'waiting' });
  });

  it('reads absolute orientation and turns it to true north', () => {
    const h = harness();
    // Upright, back toward magnetic north: true heading = the declination.
    h.send('deviceorientationabsolute', { alpha: 0, ...upright, absolute: true });
    expect(Math.abs(turnBetween(headingOf(h.last()), DECLINATION))).toBeLessThan(1e-9);
    const state = h.last();
    expect(state?.status === 'on' && state.reading.halfWidthDeg).toBe(10);
  });

  it('accepts orientation events marked absolute (Firefox)', () => {
    const h = harness();
    h.send('deviceorientation', { alpha: 270, ...upright, absolute: true });
    expect(Math.abs(turnBetween(headingOf(h.last()), 90 + DECLINATION))).toBeLessThan(1e-9);
  });

  it('goes by the top of the screen when the page has turned with the phone', () => {
    const h = harness(undefined, 90);
    // Flat, its own top edge toward magnetic west: up on the screen is magnetic north.
    h.send('deviceorientationabsolute', { alpha: 90, beta: 0, gamma: 0, absolute: true });
    expect(Math.abs(turnBetween(headingOf(h.last()), DECLINATION))).toBeLessThan(1e-9);
  });

  it("uses Safari's compass heading, with its accuracy as the beam's half-width", () => {
    const h = harness();
    h.send('deviceorientation', {
      alpha: 12,
      ...upright,
      absolute: false,
      webkitCompassHeading: 90,
      webkitCompassAccuracy: 25,
    });
    expect(Math.abs(turnBetween(headingOf(h.last()), 90 + DECLINATION))).toBeLessThan(1e-9);
    const state = h.last();
    expect(state?.status === 'on' && state.reading.halfWidthDeg).toBe(25);
  });

  it('trusts the turning of an iPhone, not its compass, once raised past upright', () => {
    const h = harness();
    const safari = (alpha: number, beta: number, webkitCompassHeading: number) =>
      h.send('deviceorientation', { alpha, beta, gamma: 0, webkitCompassHeading });
    // Leaning back in the hand, toward magnetic east; its alpha starts anywhere.
    safari(200, 60, 90);
    expect(Math.abs(turnBetween(headingOf(h.last()), 90 + DECLINATION))).toBeLessThan(1e-9);
    // Raised to the Moon the top edge points back over the shoulder, and so may the compass.
    safari(200, 125, 270);
    expect(Math.abs(turnBetween(headingOf(h.last()), 90 + DECLINATION))).toBeLessThan(1e-9);
    safari(170, 125, 300);
    expect(Math.abs(turnBetween(headingOf(h.last()), 120 + DECLINATION))).toBeLessThan(1e-9);
    // Lowered again, the compass has the last word.
    safari(170, 60, 118);
    expect(Math.abs(turnBetween(headingOf(h.last()), 118 + DECLINATION))).toBeLessThan(1e-9);
  });

  it('keeps the half-width at 10° or more', () => {
    const h = harness();
    for (const accuracy of [5, -1]) {
      h.send('deviceorientation', {
        alpha: 0,
        ...upright,
        webkitCompassHeading: 0,
        webkitCompassAccuracy: accuracy,
      });
      const state = h.last();
      expect(state?.status === 'on' && state.reading.halfWidthDeg).toBe(10);
    }
  });

  it('ignores relative orientation once absolute events come, and relative-only events always', () => {
    const h = harness();
    h.send('deviceorientation', { alpha: 40, ...upright, absolute: false });
    expect(h.states).toHaveLength(1);
    h.send('deviceorientationabsolute', { alpha: 0, ...upright, absolute: true });
    h.send('deviceorientation', { alpha: 0, ...upright, webkitCompassHeading: 180 });
    expect(h.states).toHaveLength(2);
  });

  it('says the device has no compass when nothing usable comes within the timeout', () => {
    const h = harness();
    expect(COMPASS_TIMEOUT_MS).toBe(2000);
    h.send('deviceorientation', { alpha: 40, ...upright, absolute: false });
    h.runTimers();
    expect(h.last()).toEqual({ status: 'unavailable', message: NO_COMPASS });
    h.send('deviceorientationabsolute', { alpha: 0, ...upright, absolute: true });
    expect(h.last()?.status).toBe('unavailable');
  });

  it('ignores events with missing angles', () => {
    const h = harness();
    h.send('deviceorientationabsolute', { alpha: null, beta: null, gamma: null, absolute: true });
    expect(h.states).toHaveLength(1);
  });

  it('asks for permission first where the browser requires it', async () => {
    const denied = harness(() => Promise.resolve('denied'));
    await Promise.resolve();
    await Promise.resolve();
    expect(denied.last()).toEqual({ status: 'unavailable', message: MOTION_DENIED });

    const granted = harness(() => Promise.resolve('granted'));
    await Promise.resolve();
    await Promise.resolve();
    granted.send('deviceorientationabsolute', { alpha: 0, ...upright, absolute: true });
    expect(granted.last()?.status).toBe('on');
  });

  it('treats a failed permission request as denied', async () => {
    const h = harness(() => Promise.reject(new Error('not from a tap')));
    await Promise.resolve();
    await Promise.resolve();
    expect(h.last()).toEqual({ status: 'unavailable', message: MOTION_DENIED });
  });

  it('stops listening and cancels the timeout when stopped', () => {
    const h = harness();
    h.stop();
    h.send('deviceorientationabsolute', { alpha: 0, ...upright, absolute: true });
    expect(h.timers.size).toBe(0);
    expect(h.states).toHaveLength(1);
  });
});
