import { describe, expect, it } from 'vitest';
import { swipeCloses, swipeKind, toEdge } from './swipe';

describe('toEdge', () => {
  it('counts the way toward the edge the card came from', () => {
    expect(toEdge('bottom', 5, 40)).toBe(40);
    expect(toEdge('top', 5, 40)).toBe(-40);
    expect(toEdge('left', -30, 4)).toBe(30);
  });
});

describe('swipeKind', () => {
  it('waits for the finger to really move', () => {
    expect(swipeKind('bottom', 1, 2)).toBe('unknown');
  });

  it('knows a swipe toward the edge from a scroll and a sideways move', () => {
    expect(swipeKind('bottom', 2, 9)).toBe('away');
    expect(swipeKind('bottom', 2, -9)).toBe('other');
    expect(swipeKind('bottom', 9, 5)).toBe('other');
    expect(swipeKind('top', 2, -9)).toBe('away');
    expect(swipeKind('left', -9, 5)).toBe('away');
    expect(swipeKind('left', 9, 5)).toBe('other');
  });
});

describe('swipeCloses', () => {
  const size = 400;
  it('closes a card pulled a quarter of its size', () => {
    expect(swipeCloses({ px: 101, size, speed: 0 })).toBe(true);
    expect(swipeCloses({ px: 99, size, speed: 0 })).toBe(false);
  });

  it('closes on a short quick flick', () => {
    expect(swipeCloses({ px: 30, size, speed: 0.6 })).toBe(true);
    expect(swipeCloses({ px: 30, size, speed: 0.2 })).toBe(false);
  });

  it('stays when the finger flicks it back', () => {
    expect(swipeCloses({ px: 200, size, speed: -0.6 })).toBe(false);
  });
});
