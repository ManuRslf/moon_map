import { beforeEach, describe, expect, it } from 'vitest';
import { bend, createTape, shortWayRound, stretches, unbend, type Tape } from './tape';

describe('bend', () => {
  it('makes room for the words in the middle and leaves the rest evenly spaced', () => {
    expect(bend(0, 33, 22)).toBe(0);
    expect(bend(33, 33, 22)).toBe(55);
    expect(bend(99, 33, 22)).toBe(121);
    expect(bend(-99, 33, 22)).toBe(-121);
  });

  it('is undone by unbend', () => {
    for (const x of [-140, -33, -8, 0, 5, 33, 66, 200]) {
      expect(unbend(bend(x, 33, 22), 33, 22)).toBeCloseTo(x, 9);
    }
  });
});

describe('shortWayRound', () => {
  it('goes the short way between two clock times', () => {
    expect(shortWayRound(23, 1, 24)).toBe(2);
    expect(shortWayRound(1, 23, 24)).toBe(-2);
    expect(shortWayRound(10, 10 + 24 * 90, 24)).toBe(0);
    expect(Math.abs(shortWayRound(0, 12, 24))).toBe(12);
  });
});

describe('stretches', () => {
  const rise = { kind: 'rise' as const, ms: 100 };
  const set = { kind: 'set' as const, ms: 300 };

  it('is up between a rise and a set, and down around them', () => {
    expect(stretches([rise, set], 0, 400, false)).toEqual([
      { from: 0, to: 100, up: false },
      { from: 100, to: 300, up: true },
      { from: 300, to: 400, up: false },
    ]);
  });

  it('is up before a set that comes first', () => {
    expect(stretches([set], 200, 400, false)[0]).toEqual({ from: 200, to: 300, up: true });
  });

  it('is one stretch when nothing happens', () => {
    expect(stretches([], 0, 400, true)).toEqual([{ from: 0, to: 400, up: true }]);
  });
});

describe('createTape', () => {
  let time: number;
  let frames: Map<number, () => void>;
  let written: number[];
  let shown: number[];
  let calm: boolean;
  let tape: Tape;

  /** Lets `ms` pass, frame by frame. */
  function wait(ms: number) {
    for (const end = time + ms; time < end;) {
      time += 16;
      const due = [...frames.values()];
      frames.clear();
      for (const run of due) run();
    }
  }

  beforeEach(() => {
    time = 1000;
    frames = new Map();
    written = [];
    shown = [];
    calm = false;
    let id = 0;
    tape = createTape(
      {
        now: () => time,
        requestFrame: (run) => {
          frames.set(++id, run);
          return id;
        },
        cancelFrame: (frame) => {
          frames.delete(frame);
        },
      },
      {
        px: 50,
        start: 10,
        rest: Math.round,
        write: (value) => written.push(value),
        onAt: (at) => shown.push(at),
        isCalm: () => calm,
      },
    );
  });

  it('follows the finger, the other way: pulled left, time moves on', () => {
    tape.press(200);
    expect(tape.move(198, time)).toBe(false); // a finger settling
    expect(tape.move(150, (time += 16))).toBe(true);
    expect(tape.at()).toBeCloseTo(11);
    expect(written.at(-1)).toBeCloseTo(11);
  });

  it('rolls on after a flick and rests on a whole step', () => {
    tape.press(200);
    for (let x = 190; x >= 100; x -= 10) tape.move(x, (time += 10));
    tape.release(time);
    wait(700);
    expect(tape.at()).toBeGreaterThan(12); // where the finger left it
    expect(tape.at()).toBe(Math.round(tape.at()));
    expect(written.at(-1)).toBe(tape.at());
  });

  it('does not roll when the finger has paused', () => {
    tape.press(200);
    tape.move(150, (time += 10));
    tape.release((time += 200));
    wait(700);
    expect(tape.at()).toBe(11);
  });

  it('says a press without a move was a tap, and stays', () => {
    tape.press(200);
    expect(tape.release(time)).toBe(true);
    wait(700);
    expect(written).toEqual([]);
    expect(tape.at()).toBe(10);
  });

  it('stops under a finger', () => {
    tape.go(20);
    wait(100);
    const at = tape.at();
    tape.press(200);
    wait(300);
    expect(tape.at()).toBe(at);
  });

  it('adds up key presses that come faster than it moves', () => {
    tape.step(1);
    wait(32);
    tape.step(1);
    tape.step(1);
    wait(700);
    expect(tape.at()).toBe(13);
  });

  it('is pushed by a wheel, and rests when told to', () => {
    tape.push(20);
    tape.push(10);
    expect(tape.at()).toBeCloseTo(10.6);
    expect(written.at(-1)).toBeCloseTo(10.6);
    tape.go(tape.at());
    wait(700);
    expect(tape.at()).toBe(11);
  });

  it('goes at once when asked for less motion', () => {
    calm = true;
    tape.go(14.2);
    expect(tape.at()).toBe(14);
    expect(written).toEqual([14]);
  });

  it('follows a change from elsewhere, without writing it back', () => {
    tape.follow(12);
    expect(tape.at()).toBe(12);
    expect(written).toEqual([]);
  });

  it('glides to a change from elsewhere when told where from', () => {
    tape.follow(14, 10);
    expect(tape.at()).toBe(10);
    wait(100);
    expect(tape.at()).toBeGreaterThan(10);
    expect(tape.at()).toBeLessThan(14);
    wait(700);
    expect(tape.at()).toBe(14);
    expect(written).toEqual([]);
  });

  it('gives up its own way for a change from elsewhere', () => {
    tape.go(20);
    wait(50);
    written.length = 0;
    tape.follow(3);
    wait(700);
    expect(tape.at()).toBe(3);
    expect(written).toEqual([]);
  });

  it('ignores the echo of what it writes itself', () => {
    const echoing: Tape = createTape(
      { now: () => time, requestFrame: () => 0, cancelFrame: () => undefined },
      {
        px: 50,
        start: 10,
        rest: Math.round,
        write: (value) => echoing.follow(Math.round(value)),
        onAt: () => undefined,
        isCalm: () => false,
      },
    );
    echoing.press(200);
    echoing.move(180, time);
    expect(echoing.at()).toBeCloseTo(10.4);
  });
});
