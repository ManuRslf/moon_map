import { describe, expect, it } from 'vitest';
import { geodesicDestination } from '../geo/geodesic';
import type { Observer } from '../types';
import { placeSummits } from './classify';
import { mayReach, type SummitCell } from './reach';
import type { Summit } from './types';

const GENEVA: Observer = { latitude: 46.2096, longitude: 6.1503, elevationM: 375 };
const PARIS: Observer = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };

/** A deterministic stream of numbers in [0, 1). */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

describe('mayReach', () => {
  const MONT_BLANC_CELL: SummitCell = { south: 45, west: 6, maxHeightM: 4807 };

  it('reaches a cell whose highest summit can top the horizon', () => {
    expect(mayReach(GENEVA, true, [MONT_BLANC_CELL])).toBe(true);
  });

  it('does not reach a cell beyond every horizon', () => {
    expect(mayReach(PARIS, true, [MONT_BLANC_CELL])).toBe(false);
    expect(mayReach(GENEVA, true, [])).toBe(false);
  });

  it('is never stricter than placeSummits, for any summit in the cell', () => {
    const next = random(7);
    let inRange = 0;
    for (let k = 0; k < 3000; k += 1) {
      const summit: Summit = {
        id: k,
        name: 'S',
        latitude: 45 + next(),
        longitude: 6 + next(),
        heightM: 4807 * next(),
      };
      const observer = {
        ...geodesicDestination(summit, next() * 360, 50 + next() * 400),
        elevationM: next() * 3000,
      };
      const refraction = next() < 0.5;
      if (placeSummits(observer, refraction, [summit]).length === 0) continue;
      inRange += 1;
      expect(mayReach(observer, refraction, [MONT_BLANC_CELL])).toBe(true);
    }
    expect(inRange).toBeGreaterThan(300);
  });
});
