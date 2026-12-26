import { describe, expect, it } from 'vitest';
import { createGlide, GLIDE_MS } from './glide';

function setup() {
  let now = 0;
  let next: (() => void) | null = null;
  const offsets: number[] = [];
  const glide = createGlide({
    now: () => now,
    requestFrame: (run) => {
      next = run;
      return 1;
    },
    cancelFrame: () => {
      next = null;
    },
    onOffset: (deg) => offsets.push(deg),
  });
  const frame = (at: number) => {
    now = at;
    const run = next;
    next = null;
    run?.();
  };
  return { glide, offsets, frame, idle: () => next === null };
}

describe('createGlide', () => {
  it('starts where the Moon was and ends where it is, in under half a second', () => {
    const { glide, offsets, frame, idle } = setup();
    glide.jump(100, 160);
    expect(offsets).toEqual([-60]);
    frame(GLIDE_MS / 2);
    const middle = offsets.at(-1) ?? 0;
    expect(middle).toBeLessThan(0);
    expect(middle).toBeGreaterThan(-60);
    frame(GLIDE_MS);
    expect(offsets.at(-1)).toBe(0);
    expect(idle()).toBe(true);
    expect(GLIDE_MS).toBeLessThan(500);
  });

  it('goes the short way, across north too', () => {
    const { glide, offsets } = setup();
    glide.jump(350, 20);
    expect(offsets).toEqual([-30]);
    glide.stop();
    glide.jump(20, 350);
    expect(offsets.at(-1)).toBe(30);
  });

  it('a second jump goes on from where the Moon is seen', () => {
    const { glide, offsets, frame } = setup();
    glide.jump(100, 160);
    frame(GLIDE_MS / 2);
    const seen = 160 + (offsets.at(-1) ?? 0);
    glide.jump(160, 200);
    expect(200 + (offsets.at(-1) ?? 0)).toBeCloseTo(seen, 9);
  });

  it('a jump to nearly the same direction does not glide', () => {
    const { glide, offsets, idle } = setup();
    glide.jump(100, 100.2);
    expect(offsets).toEqual([]);
    expect(idle()).toBe(true);
  });

  it('stops at once where the Moon is', () => {
    const { glide, offsets, idle } = setup();
    glide.jump(100, 160);
    glide.stop();
    expect(offsets.at(-1)).toBe(0);
    expect(idle()).toBe(true);
  });
});
