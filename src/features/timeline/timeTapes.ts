import { createStore } from 'zustand/vanilla';
import { useAppStore } from '../../app/store';
import { sunsetBetween } from '../../core/astro/sun';
import { dayNumber, onDay, roundToMinutes } from '../../core/time/days';
import { instantToWallTime, timeZoneAt } from '../../core/time/zone';
import type { Observer } from '../../core/types';
import { createTape, shortWayRound, type TapeClock } from './tape';

export const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/** A day on the tape of days and an hour on that of hours, px. */
export const DAY_PX = 46;
export const HOUR_PX = 38;
/** The hours rest on whole steps of the clock, minutes. */
export const STEP_MINUTES = 5;
/** The years 0 to 9999, as days since 1970: what a date field can say. */
export const FIRST_DAY = -719_528;
export const LAST_DAY = 2_932_896;
/** Locked to the sunset, the hours can be pulled so far from it, minutes: further lets go. */
export const LOCK_REACH = 90;
/** Let go of this near the sunset, the hours rest on it, minutes: free, and locked. */
const DRAWN_IN = 10;
const DRAWN_IN_LOCKED = 5;
/** From a far date the tape of days glides only so many. */
const GLIDE_DAYS = 6;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const isCalm = () => reducedMotion.matches;

const clock: TapeClock = {
  now: () => performance.now(),
  requestFrame: (run) => requestAnimationFrame(run),
  cancelFrame: (id) => {
    cancelAnimationFrame(id);
  },
};

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const now = () => {
  const { instant, observer } = useAppStore.getState();
  return { instant, observer, timeZone: timeZoneAt(observer.latitude, observer.longitude) };
};
const today = () => {
  const { instant, timeZone } = now();
  return dayNumber(instant, timeZone);
};
const wallNow = () => {
  const { instant, timeZone } = now();
  return instantToWallTime(instant, timeZone);
};

function setInstant(next: Date) {
  const { instant, setInstant: set } = useAppStore.getState();
  if (next.getTime() !== instant.getTime()) set(next);
}

const MIDNIGHT = { hour: 0, minute: 0 };
const toMinute = (ms: number) => Math.round(ms / MINUTE_MS) * MINUTE_MS;

const sunsets = new Map<number, Date | null>();
let sunsetsOf: Observer | undefined;
/** The sunset on a day of the place's calendar, to the minute; null without one (near the poles). */
export function sunsetOn(day: number): Date | null {
  const { observer } = useAppStore.getState();
  if (sunsetsOf !== observer || sunsets.size > 1000) sunsets.clear();
  sunsetsOf = observer;
  let found = sunsets.get(day);
  if (found === undefined) {
    const { timeZone } = now();
    const exact = sunsetBetween(
      observer,
      onDay(day, MIDNIGHT, timeZone),
      onDay(day + 1, MIDNIGHT, timeZone),
    );
    // Whole minutes, as every time in the app; never on the next day by that.
    found = exact && new Date(Math.floor(exact.getTime() / MINUTE_MS) * MINUTE_MS);
    sunsets.set(day, found);
  }
  return found;
}

export type TimeTapes = ReturnType<typeof createTimeTapes>;

/**
 * The tape of days and the tape of hours, tied to the app's instant: pulling one sets it, step by step;
 * set from anywhere else, they follow (after a jump, gliding there). The days are counted by the
 * place's calendar, the hours by the real time that passes.
 *
 * Locked to the sunset, a new day keeps the time from its sunset instead of the clock time. Pulling the
 * hours changes how far from it, and lets go at LOCK_REACH; so does any change of the time from elsewhere.
 */
export function createTimeTapes() {
  const at = createStore(() => ({
    /** What stands under the mark: a day (dayNumber), and hours since 1970. */
    day: today(),
    hours: now().instant.getTime() / HOUR_MS,
    /** Locked to the sunset: so many minutes after it (or before). */
    lock: null as number | null,
    /** The days are being turned, by a finger or a jump; not carried along by the hours. */
    turning: false,
  }));
  const lock = () => at.getState().lock;
  /** What the lock last set, and where: anything else is a change from elsewhere. */
  let aimed: { ms: number; observer: Observer } | null = null;
  /** The clock time a new date keeps: not that of a day which skips it. */
  let kept = wallNow();
  let ahead = kept.offsetMinutes / 60;
  let shownDay = at.getState().day;

  /** The time a day gets: its sunset while locked, else (or without one) the same clock time. */
  function timeOn(day: number): Date {
    const { timeZone } = now();
    const sunset = lock() === null ? null : sunsetOn(day);
    if (!sunset) return onDay(day, kept, timeZone);
    const time = new Date(sunset.getTime() + (lock() ?? 0) * MINUTE_MS);
    return dayNumber(time, timeZone) === day ? time : sunset;
  }
  function aim(next: Date, set: (next: Date) => void) {
    if (lock() !== null) aimed = { ms: next.getTime(), observer: now().observer };
    set(next);
  }
  function release() {
    aimed = null;
    at.setState({ lock: null });
  }
  /** Minutes from the sunset of the day under the mark. */
  function fromSunset(ms: number): number | null {
    const sunset = sunsetOn(today());
    return sunset && Math.round((ms - sunset.getTime()) / MINUTE_MS);
  }

  const days = createTape(clock, {
    px: DAY_PX,
    start: shownDay,
    rest: (value) => between(Math.round(value), FIRST_DAY, LAST_DAY),
    write: (value) => {
      shownDay = between(Math.round(value), FIRST_DAY, LAST_DAY);
      if (shownDay === today()) return;
      const clockTime = kept;
      at.setState({ turning: true });
      aim(timeOn(shownDay), setInstant);
      if (lock() === null || !sunsetOn(shownDay)) kept = clockTime;
    },
    onAt: (day) => at.setState({ day }),
    isCalm,
  });
  const hours = createTape(clock, {
    px: HOUR_PX,
    start: at.getState().hours,
    rest: (value, stepped) => {
      const ms = between(value, FIRST_DAY * 24, LAST_DAY * 24) * HOUR_MS;
      const from = fromSunset(ms);
      const locked = lock() !== null && from !== null && Math.abs(from) <= LOCK_REACH;
      const near = locked ? DRAWN_IN_LOCKED - 1 : stepped ? 0 : DRAWN_IN;
      if (from !== null && Math.abs(from) <= near) return (ms - from * MINUTE_MS) / HOUR_MS;
      return (locked ? toMinute(ms) : roundToMinutes(ms, STEP_MINUTES, now().timeZone)) / HOUR_MS;
    },
    write: (value) => {
      const ms = toMinute(value * HOUR_MS);
      if (lock() !== null) {
        const from = fromSunset(ms);
        const sameDay = dayNumber(new Date(ms), now().timeZone) === today();
        if (from === null || Math.abs(from) > LOCK_REACH || !sameDay) {
          release();
        } else {
          const offset = Math.abs(from) < DRAWN_IN_LOCKED ? 0 : from;
          at.setState({ lock: offset });
          aim(timeOn(today()), setInstant);
          return;
        }
      }
      setInstant(new Date(ms));
    },
    onAt: (value) => at.setState({ hours: value }),
    isCalm,
  });

  function follow(jumped: boolean) {
    const { instant, observer } = now();
    if (aimed && aimed.ms !== instant.getTime()) release();
    if (aimed && aimed.observer !== observer) {
      // Another place: its own sunset.
      const next = timeOn(today());
      aimed = { ms: next.getTime(), observer };
      if (next.getTime() !== instant.getTime()) {
        useAppStore.getState().jumpTo(next);
        return;
      }
    }
    const wall = wallNow();
    const day = today();
    if (day !== shownDay || jumped) {
      at.setState({ turning: jumped });
      days.follow(day, day + between(days.at() - day, -GLIDE_DAYS, GLIDE_DAYS));
      shownDay = day;
    }
    const value = now().instant.getTime() / HOUR_MS;
    const wasAhead = ahead;
    ahead = wall.offsetMinutes / 60;
    kept = wall;
    // The same time on another day is where the tape already is.
    const way = shortWayRound(hours.at() + wasAhead, value + ahead, 24);
    hours.follow(value, jumped ? value - way : undefined);
  }

  return {
    at,
    days,
    hours,
    timeOn,
    /** Goes to the sunset of the day and stays with it, whichever day is slid to. */
    lockToSunset() {
      if (!sunsetOn(today())) return;
      at.setState({ lock: 0 });
      aim(timeOn(today()), useAppStore.getState().jumpTo);
    },
    release,
    /** A date picked: at its sunset while locked. Returns whether it was. */
    pickLocked(day: number): boolean {
      if (lock() === null) return false;
      aim(timeOn(day), useAppStore.getState().jumpTo);
      return true;
    },
    /** Follows the app's instant. Returns how to stop. */
    start(): () => void {
      follow(false);
      const unsubscribe = useAppStore.subscribe((state, before) => {
        if (state.instant === before.instant && state.observer === before.observer) return;
        follow(state.jumps !== before.jumps);
      });
      return () => {
        unsubscribe();
        days.stop();
        hours.stop();
      };
    },
  };
}
