/**
 * An endless tape pulled under a fixed mark, for the date and the time on the map. Pure: the
 * component draws it (TimeTapes) and says what a value means.
 */

/** Less than this is a finger settling, px. */
const SLOP_PX = 3;
/** After a pause this long the tape stays where the finger lets it go, ms. */
const PAUSE_MS = 80;
/** How far a flick rolls: as far as the finger would have gone in this time, ms. */
const ROLL_MS = 190;
/** How much of a finger's speed is its latest step. */
const FRESH = 0.4;
/** How long the tape takes on its own way, ms: by the way, between these. */
const MS_PER_PX = 2.2;
const LEAST_MS = 160;
const MOST_MS = 620;
/** After a change from elsewhere: as long as the Moon glides on the map (glide.ts). */
const FOLLOW_MS = 400;

/** Room for the words under the mark: what lies near it moves away from the middle, px. */
export function bend(x: number, reach: number, room: number): number {
  return x + Math.sign(x) * room * Math.min(1, Math.abs(x) / reach);
}

/** Where on the even tape a place on the bent one is. */
export function unbend(x: number, reach: number, room: number): number {
  const far = Math.abs(x);
  return far > reach + room ? x - Math.sign(x) * room : (x * reach) / (reach + room);
}

/** From one value to another on a dial that repeats: at most half a turn, either way. */
export function shortWayRound(from: number, to: number, turn: number): number {
  const way = (to - from) % turn;
  return way > turn / 2 ? way - turn : way < -turn / 2 ? way + turn : way;
}

export interface Turn {
  kind: 'rise' | 'set';
  ms: number;
}

export interface Stretch {
  from: number;
  to: number;
  up: boolean;
}

/** When the Moon is up and when it is down, from its rises and sets; `up` if there are none. */
export function stretches(
  turns: readonly Turn[],
  from: number,
  to: number,
  up: boolean,
): Stretch[] {
  const inside = turns.filter(({ ms }) => ms > from && ms < to);
  const edges = [from, ...inside.map(({ ms }) => ms), to];
  const first = inside[0] ? inside[0].kind === 'set' : up;
  return edges.slice(1).map((end, i) => ({
    from: edges[i] ?? from,
    to: end,
    up: i === 0 ? first : inside[i - 1]?.kind === 'rise',
  }));
}

export interface TapeClock {
  now: () => number;
  requestFrame: (run: () => void) => number;
  cancelFrame: (id: number) => void;
}

export interface TapeOptions {
  /** One unit on the tape, px. */
  px: number;
  start: number;
  /** The nearest value the tape may rest on. */
  rest: (value: number) => number;
  /** The tape was moved here, by a finger or on its own way. */
  write: (value: number) => void;
  /** What stands under the mark now. */
  onAt: (at: number) => void;
  /** Less motion was asked for: it goes at once. */
  isCalm: () => boolean;
}

export type Tape = ReturnType<typeof createTape>;

export function createTape(
  clock: TapeClock,
  { px, start, rest, write, onAt, isCalm }: TapeOptions,
) {
  let at = start;
  /** Where the tape is going on its own way. */
  let goal: number | null = null;
  let frame: number | undefined;
  let writing = false;
  let finger: {
    x: number;
    at: number;
    moved: boolean;
    last: number;
    time: number;
    speed: number;
  } | null = null;

  function show(next: number) {
    at = next;
    onAt(next);
  }

  function put(next: number) {
    show(next);
    writing = true;
    try {
      write(next);
    } finally {
      writing = false;
    }
  }

  function stop() {
    if (frame !== undefined) clock.cancelFrame(frame);
    frame = undefined;
    goal = null;
  }

  /** Eases to `to`; `move` shows each step. */
  function ease(to: number, ms: number, move: (value: number) => void) {
    stop();
    if (isCalm() || ms <= 0) {
      move(to);
      return;
    }
    goal = to;
    const from = at;
    const startedAt = clock.now();
    const step = () => {
      const left = Math.max(0, 1 - (clock.now() - startedAt) / ms);
      if (left > 0) {
        frame = clock.requestFrame(step);
      } else {
        frame = undefined;
        goal = null;
      }
      move(left > 0 ? to + (from - to) * left ** 3 : to);
    };
    frame = clock.requestFrame(step);
  }

  function go(to: number) {
    const target = rest(to);
    const way = Math.abs(target - at) * px;
    if (way < 1e-3) {
      stop();
      return;
    }
    ease(target, Math.min(MOST_MS, Math.max(LEAST_MS, way * MS_PER_PX)), put);
  }

  return {
    at: () => at,
    /** A finger lands on it: it stops. */
    press(x: number) {
      stop();
      finger = { x, at, moved: false, last: x, time: clock.now(), speed: 0 };
    },
    /** The finger moves. Returns whether it is pulling the tape. */
    move(x: number, time: number): boolean {
      if (!finger) return false;
      if (!finger.moved && Math.abs(x - finger.x) <= SLOP_PX) return false;
      const speed = (x - finger.last) / Math.max(1, time - finger.time);
      finger = {
        ...finger,
        moved: true,
        last: x,
        time,
        speed: (1 - FRESH) * finger.speed + FRESH * speed,
      };
      put(finger.at - (x - finger.x) / px);
      return true;
    },
    /** The finger is gone: the tape rolls on and rests. Returns whether that was only a tap. */
    release(time: number): boolean {
      if (!finger) return false;
      const { moved, speed, time: last } = finger;
      finger = null;
      go(at - (moved && time - last <= PAUSE_MS ? (speed * ROLL_MS) / px : 0));
      return !moved;
    },
    /** To this value, or the nearest it may rest on. */
    go,
    /** So much further, counted from where it is already going. */
    step(by: number) {
      go((goal ?? at) + by);
    },
    /** A wheel turned so far, px: it stays where that leaves it until told to rest (`go`). */
    push(byPx: number) {
      stop();
      put(at + byPx / px);
    },
    /** The value changed elsewhere: shown at once, or gliding there from `from`. */
    follow(value: number, from?: number) {
      if (writing) return;
      stop();
      if (finger) finger = { ...finger, x: finger.last, at: value };
      if (from === undefined || isCalm()) {
        show(value);
        return;
      }
      show(from);
      ease(value, FOLLOW_MS, show);
    },
    stop,
  };
}
