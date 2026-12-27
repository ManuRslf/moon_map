import { turnBetween } from '../../core/geo/angles';

/** The map stays still for less than this: a hand trembles, and so does a compass, degrees. */
const STEADY_DEG = 1.5;
/** Closer to north than this is north, degrees. */
const NORTH_DEG = 0.01;

/** The first turn once the compass is on, those that keep up with the phone, and the one back. */
export type TurnKind = 'start' | 'follow' | 'north';

/**
 * Keeps up on the map what the phone points at, and puts north back up once the compass is off. A
 * finger on the map, and whatever else moves it, goes first: the turn waits and then catches up.
 */
export function createMapTurn(env: {
  /** Where the phone points; null while the compass is off. */
  heading: () => number | null;
  /** The direction now up on the map. */
  bearing: () => number;
  moving: () => boolean;
  /** A finger is on the map. */
  held: () => boolean;
  turnTo: (deg: number, kind: TurnKind) => void;
}) {
  let on = false;
  /** Where a running turn that follows the phone is going. */
  let aim: number | null = null;

  function update(): void {
    if (env.held()) return;
    const heading = env.heading();
    if (heading === null) {
      if (aim === null && env.moving()) return;
      on = false;
      aim = null;
      if (Math.abs(turnBetween(env.bearing(), 0)) > NORTH_DEG) env.turnTo(0, 'north');
      return;
    }
    if (aim === null && env.moving()) return;
    if (!on) {
      on = true;
      env.turnTo(heading, 'start');
      return;
    }
    if (Math.abs(turnBetween(aim ?? env.bearing(), heading)) < STEADY_DEG) return;
    aim = heading;
    env.turnTo(heading, 'follow');
  }

  return {
    /** The phone or the compass changed, or the finger is gone. */
    update,
    /** The map came to rest, there or stopped on the way. */
    rested(): void {
      aim = null;
      update();
    },
  };
}
