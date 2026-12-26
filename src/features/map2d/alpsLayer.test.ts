import { describe, expect, it } from 'vitest';
import type { DaySummit } from '../../core/alps/types';
import {
  ALPS_NAMES,
  ALPS_SOURCE,
  alpsFeatures,
  alpsGlowFilter,
  alpsNamesFilter,
  namesUnder,
} from './alpsLayer';

const summit = (id: number, weight: number, visibility: DaySummit['visibility']): DaySummit => ({
  id,
  name: `S${String(id)}`,
  latitude: 45 + id / 4,
  longitude: 6 + id / 4,
  heightM: 3000 + id,
  distanceM: 50_000,
  azimuthDeg: 120,
  altitudeDeg: 3,
  visibility,
  approach: { time: new Date('2026-03-10T21:00:00Z'), separationDeg: 1 },
  weight,
});

describe('alpsFeatures', () => {
  it('places one point per summit with its name and heat, halved when it may be hidden', () => {
    const collection = alpsFeatures([summit(1, 0.8, 'visible'), summit(2, 0.4, 'borderline')]);
    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features).toEqual([
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [6.25, 45.25] },
        properties: { id: 1, name: 'S1', weight: 0.8 },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [6.5, 45.5] },
        properties: { id: 2, name: 'S2', weight: 0.2 },
      },
    ]);
  });

  it('is empty without summits', () => {
    expect(alpsFeatures([]).features).toEqual([]);
  });
});

describe('alpsGlowFilter', () => {
  it('keeps the summits the Moon is around now, by id', () => {
    expect(alpsGlowFilter([2, 7])).toEqual(['in', ['get', 'id'], ['literal', [2, 7]]]);
    expect(alpsGlowFilter([])).toEqual(['in', ['get', 'id'], ['literal', []]]);
  });
});

describe('the summit names', () => {
  it('names each heat spot, the strongest alignments first where names would overlap', () => {
    expect(ALPS_NAMES).toMatchObject({ type: 'symbol', source: ALPS_SOURCE });
    expect(ALPS_NAMES.layout?.['text-field']).toEqual(['get', 'name']);
    // Lower keys are placed first and win collisions: the heaviest summit gets the lowest key.
    expect(ALPS_NAMES.layout?.['symbol-sort-key']).toEqual(['-', ['get', 'weight']]);
    expect(ALPS_NAMES.layout?.['text-allow-overlap']).not.toBe(true);
  });

  it('leaves out the names it is told to', () => {
    expect(alpsNamesFilter([7, 9])).toEqual(['!', ['in', ['get', 'id'], ['literal', [7, 9]]]]);
  });
});

describe('namesUnder', () => {
  const buttons = { left: 300, top: 40, right: 340, bottom: 240 };
  const named = (id: number, name: string, x: number, y: number) => ({ id, name, at: { x, y } });

  it('finds the names that would run under the buttons', () => {
    const names = [
      named(1, 'Mont Blanc', 290, 100), // written under its point, half of it past the buttons' edge
      named(2, 'Mont Blanc', 200, 100),
      named(3, 'Mont Blanc', 290, 300),
      named(4, 'Mont Blanc', 290, 30), // its point is above them, its name is not
    ];
    expect(namesUnder(names, [buttons])).toEqual([1, 4]);
  });

  it('a long name breaks into lines rather than reach further', () => {
    const long = 'Aiguille du Midi de la Grande Traversée';
    expect(namesUnder([named(1, long, 230, 100)], [buttons])).toEqual([]);
    expect(namesUnder([named(1, long, 260, 100)], [buttons])).toEqual([1]);
  });
});
