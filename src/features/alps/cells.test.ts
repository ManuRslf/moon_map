import { describe, expect, it } from 'vitest';
import { placeSummits } from '../../core/alps/classify';
import { mayReach } from '../../core/alps/reach';
import type { Observer } from '../../core/types';
import file from './alpsPeaks.json';
import { ALPS_CELLS } from './cells';
import { parseAlpsPeaks } from './peaks';

const summits = parseAlpsPeaks(file);
const at = (latitude: number, longitude: number, elevationM: number): Observer => ({
  latitude,
  longitude,
  elevationM,
});

describe('the shipped summit cells', () => {
  it('hold every shipped summit, each cell no lower than its summits', () => {
    for (const summit of summits) {
      const cell = ALPS_CELLS.find(
        (c) => c.south === Math.floor(summit.latitude) && c.west === Math.floor(summit.longitude),
      );
      expect(cell?.maxHeightM, summit.name).toBeGreaterThanOrEqual(summit.heightM);
    }
  });

  it('tell Greenwich and Paris out of range, Geneva and Lyon in', () => {
    expect(mayReach(at(51.4779, -0.0015, 46), true, ALPS_CELLS)).toBe(false);
    expect(mayReach(at(48.8566, 2.3522, 35), true, ALPS_CELLS)).toBe(false);
    expect(mayReach(at(46.2096, 6.1503, 375), true, ALPS_CELLS)).toBe(true);
    expect(mayReach(at(45.7622, 4.8225, 290), true, ALPS_CELLS)).toBe(true);
  });

  // One case a place: placing every summit is slow enough that eight together near the time limit.
  it.each([
    ['the Vosges', at(47.9, 7.0, 1400)],
    ['the Black Forest', at(47.9, 8.1, 1490)],
    ['the Po plain', at(45.07, 7.69, 240)],
    ['Munich', at(48.14, 11.58, 520)],
    ['Vienna’s hills', at(48.2, 16.3, 480)],
    ['the Adriatic', at(45.44, 12.33, 2)],
    ['Genoa', at(44.4, 8.9, 20)],
    ['the Langres plateau', at(48.0, 5.0, 400)],
  ])('are never stricter than the summits themselves, from %s', (_, place) => {
    for (const refraction of [false, true]) {
      if (placeSummits(place, refraction, summits).length > 0) {
        expect(mayReach(place, refraction, ALPS_CELLS)).toBe(true);
      }
    }
  });
});
