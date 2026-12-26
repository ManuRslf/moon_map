import { describe, expect, it } from 'vitest';
import { losesPlace } from './losesPlace';

const map = { width: 390, height: 844 };
const none = { top: 56, left: 0, bottom: 0, right: 0 };
const card = { top: 56, left: 0, bottom: 560, right: 0 };
/** The middle of the map the panels leave free. */
const middle = { x: 195, y: (56 + 844) / 2 };

describe('losesPlace', () => {
  it('a place in the middle stays there by itself: the padding moves with it', () => {
    expect(losesPlace(middle, map, none, card)).toBe(false);
  });

  it('a place off the middle would end up under the card, or without room for its Moon', () => {
    expect(losesPlace({ x: 195, y: middle.y + 200 }, map, none, card)).toBe(true);
    expect(losesPlace({ x: 195, y: middle.y + 90 }, map, none, card)).toBe(true);
    expect(losesPlace({ x: 20, y: middle.y }, map, none, card)).toBe(true);
  });

  it('a place the user has moved out of view stays out of view', () => {
    expect(losesPlace({ x: 195, y: 900 }, map, none, card)).toBe(false);
    expect(losesPlace({ x: -40, y: 300 }, map, none, card)).toBe(false);
  });

  it('nothing to do when the free map grows', () => {
    expect(losesPlace({ x: 195, y: 200 }, map, card, none)).toBe(false);
  });
});
