import { describe, expect, it } from 'vitest';
import { geodesicDistanceKm } from '../../core/geo/geodesic';
import file from './alpsPeaks.json';
import { parseAlpsPeaks } from './peaks';

const summits = parseAlpsPeaks(file);

function find(name: RegExp) {
  const found = summits.filter((s) => name.test(s.name));
  expect(found.length, String(name)).toBeGreaterThan(0);
  return found;
}

describe('the shipped Alpine summits', () => {
  it('parse, as many as the file says, with ids from 0', () => {
    expect(summits).toHaveLength(file.count);
    expect(summits.length).toBeGreaterThan(40_000);
    expect(summits.every((s, k) => s.id === k)).toBe(true);
  });

  it('include Mont Blanc where it is, at its height', () => {
    const montBlanc = find(/^Mont Blanc\b/).filter(
      (s) => geodesicDistanceKm(s, { latitude: 45.8326, longitude: 6.8652 }) < 1,
    );
    expect(montBlanc.length).toBe(1);
    expect(montBlanc[0]?.heightM).toBeGreaterThanOrEqual(4805);
    expect(montBlanc[0]?.heightM).toBeLessThanOrEqual(4809);
  });

  it('include the Matterhorn and the Grossglockner', () => {
    expect(find(/Matterhorn/).some((s) => s.heightM >= 4470 && s.heightM <= 4480)).toBe(true);
    expect(find(/Gro(ß|ss)glockner/).some((s) => s.heightM >= 3790 && s.heightM <= 3800)).toBe(
      true,
    );
  });

  it('lie in the Alps', () => {
    // One assertion, not four for each of 46,000 summits: those took seconds.
    const outside = summits.filter(
      ({ latitude, longitude }) =>
        !(latitude > 43.5 && latitude < 48.3 && longitude > 5.1 && longitude < 16.3),
    );
    expect(outside).toEqual([]);
  });
});

describe('parseAlpsPeaks', () => {
  const good = {
    count: 2,
    names: 'A\nB',
    latitudeE4Deltas: [460_000, 10],
    longitudeE4: [70_000, 70_001],
    heightM: [3000, 3100],
  };

  it('rebuilds latitudes from their differences', () => {
    expect(parseAlpsPeaks(good)).toEqual([
      { id: 0, name: 'A', latitude: 46, longitude: 7, heightM: 3000 },
      { id: 1, name: 'B', latitude: 46.001, longitude: 7.0001, heightM: 3100 },
    ]);
  });

  it('rejects columns of different lengths and non-integer heights', () => {
    expect(() => parseAlpsPeaks({ ...good, heightM: [3000] })).toThrow();
    expect(() => parseAlpsPeaks({ ...good, heightM: [3000, 31.5] })).toThrow();
    expect(() => parseAlpsPeaks({ ...good, names: 'A' })).toThrow();
  });
});
