import { beforeEach, describe, expect, it } from 'vitest';
import { createMapTurn, type TurnKind } from './mapTurn';

/** A map that takes its turns when told to, and a phone. */
let heading: number | null;
let bearing: number;
let moving: boolean;
let held: boolean;
let asked: [number, TurnKind][];
let turn: ReturnType<typeof createMapTurn>;

/** The running turn arrives. */
function arrive() {
  const [last] = asked.slice(-1);
  if (last) bearing = last[0];
  moving = false;
  turn.rested();
}

beforeEach(() => {
  heading = null;
  bearing = 0;
  moving = false;
  held = false;
  asked = [];
  turn = createMapTurn({
    heading: () => heading,
    bearing: () => bearing,
    moving: () => moving,
    held: () => held,
    turnTo: (deg, kind) => {
      asked.push([deg, kind]);
      moving = true;
    },
  });
});

describe('createMapTurn', () => {
  it('leaves the map alone while the compass is off', () => {
    turn.update();
    expect(asked).toEqual([]);
  });

  it('starts at the first reading, waits for the map to arrive, then follows', () => {
    heading = 40;
    turn.update();
    expect(asked).toEqual([[40, 'start']]);
    heading = 60;
    turn.update();
    expect(asked).toHaveLength(1);
    arrive();
    expect(asked.at(-1)).toEqual([60, 'follow']);
  });

  it('takes a new direction while it still turns to the one before', () => {
    heading = 40;
    turn.update();
    arrive();
    for (heading of [50, 60, 70]) turn.update();
    expect(asked.slice(1).map(([deg]) => deg)).toEqual([50, 60, 70]);
  });

  it('does not follow a hand that trembles', () => {
    heading = 359.5;
    turn.update();
    arrive();
    for (heading of [0.5, 359, 358.5, 0]) turn.update();
    expect(asked).toHaveLength(1);
    heading = 3;
    turn.update();
    expect(asked.at(-1)).toEqual([3, 'follow']);
  });

  it('waits while a finger holds the map, then catches up', () => {
    heading = 40;
    turn.update();
    arrive();
    held = true;
    heading = 90;
    turn.update();
    expect(asked).toHaveLength(1);
    held = false;
    turn.update();
    expect(asked.at(-1)).toEqual([90, 'follow']);
  });

  it('waits while something else moves the map', () => {
    heading = 40;
    turn.update();
    arrive();
    moving = true;
    heading = 90;
    turn.update();
    expect(asked).toHaveLength(1);
    moving = false;
    turn.rested();
    expect(asked.at(-1)).toEqual([90, 'follow']);
  });

  it('puts north back up once the compass is off, also when a finger got in the way', () => {
    heading = 40;
    turn.update();
    arrive();
    heading = null;
    turn.update();
    expect(asked.at(-1)).toEqual([0, 'north']);
    // Stopped half-way by a finger.
    bearing = 20;
    moving = false;
    held = true;
    turn.rested();
    expect(asked).toHaveLength(2);
    held = false;
    turn.update();
    expect(asked.at(-1)).toEqual([0, 'north']);
    arrive();
    expect(asked).toHaveLength(3);
  });

  it('puts north back up when the compass goes off in the middle of a turn', () => {
    heading = 40;
    turn.update();
    arrive();
    heading = 90;
    turn.update();
    heading = null;
    turn.update();
    expect(asked.at(-1)).toEqual([0, 'north']);
  });
});
