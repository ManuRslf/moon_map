import { createStore } from 'zustand/vanilla';
import { useAppStore } from '../../app/store';
import { dayNumber, onDay, roundToMinutes } from '../../core/time/days';
import { instantToWallTime, timeZoneAt } from '../../core/time/zone';
import { createTape, shortWayRound, type TapeClock } from './tape';

export const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/** A day on the tape of days and an hour on that of hours, px. */
export const DAY_PX = 46;
export const HOUR_PX = 66;
/** The hours rest on whole steps of the clock, minutes. */
export const STEP_MINUTES = 5;
/** The years 0 to 9999, as days since 1970: what a date field can say. */
export const FIRST_DAY = -719_528;
export const LAST_DAY = 2_932_896;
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
  return { instant, timeZone: timeZoneAt(observer.latitude, observer.longitude) };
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

export type TimeTapes = ReturnType<typeof createTimeTapes>;

/**
 * The tape of days and the tape of hours, tied to the app's instant: pulling one sets it, step by step;
 * set from anywhere else, they follow (after a jump, gliding there). The days are counted by the
 * place's calendar, the hours by the real time that passes.
 */
export function createTimeTapes() {
  const at = createStore(() => ({
    /** What stands under the mark: a day (dayNumber), and hours since 1970. */
    day: today(),
    hours: now().instant.getTime() / HOUR_MS,
  }));
  /** The clock time a new date keeps: not that of a day which skips it. */
  let kept = wallNow();
  let ahead = kept.offsetMinutes / 60;
  let shownDay = at.getState().day;

  const days = createTape(clock, {
    px: DAY_PX,
    start: shownDay,
    rest: (value) => between(Math.round(value), FIRST_DAY, LAST_DAY),
    write: (value) => {
      shownDay = between(Math.round(value), FIRST_DAY, LAST_DAY);
      if (shownDay === today()) return;
      const clockTime = kept;
      setInstant(onDay(shownDay, clockTime, now().timeZone));
      kept = clockTime;
    },
    onAt: (day) => at.setState({ day }),
    isCalm,
  });
  const hours = createTape(clock, {
    px: HOUR_PX,
    start: at.getState().hours,
    rest: (value) =>
      roundToMinutes(
        between(value, FIRST_DAY * 24, LAST_DAY * 24) * HOUR_MS,
        STEP_MINUTES,
        now().timeZone,
      ) / HOUR_MS,
    write: (value) => setInstant(new Date(Math.round((value * HOUR_MS) / MINUTE_MS) * MINUTE_MS)),
    onAt: (value) => at.setState({ hours: value }),
    isCalm,
  });

  function follow(jumped: boolean) {
    const wall = wallNow();
    const day = today();
    if (day !== shownDay || jumped) {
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
