import { describe, expect, it } from 'vitest';
import { addRecent, otherPlaces, parseRecent, serializeRecent, updateRecent } from './recentPlaces';
import type { Place } from './urlState';

const place = (placeName: string | null, latitude: number, elevationKnown = true): Place => ({
  observer: { latitude, longitude: 7, elevationM: elevationKnown ? 10 : 0 },
  elevationKnown,
  placeName,
  placeChosen: true,
});
const NICE = place('Nice', 43.7);
const PARIS = place('Paris', 48.85);
const OSLO = place('Oslo', 59.9);
const ROME = place('Rome', 41.9);
const BERN = place('Bern', 46.9);

describe('addRecent', () => {
  it('puts the latest first, each place once, and keeps four', () => {
    const list = [NICE, PARIS, NICE, OSLO, ROME, BERN].reduce(addRecent, []);
    expect(list.map((p) => p.placeName)).toEqual(['Bern', 'Rome', 'Oslo', 'Nice']);
  });

  it('leaves out a place without a name', () => {
    expect(addRecent([NICE], place(null, 10))).toEqual([NICE]);
  });

  it('keeps two places of the same name apart', () => {
    expect(addRecent([PARIS], place('Paris', 33.66))).toHaveLength(2);
  });
});

describe('updateRecent', () => {
  it('fills in a height that was not known yet', () => {
    const before = place('Nice', 43.7, false);
    expect(updateRecent([PARIS, before], NICE)).toEqual([PARIS, NICE]);
  });

  it('adds nothing', () => {
    expect(updateRecent([PARIS], NICE)).toEqual([PARIS]);
  });
});

describe('the stored list', () => {
  it('comes back as it was', () => {
    expect(parseRecent(serializeRecent([NICE, PARIS]))).toEqual([NICE, PARIS]);
  });

  it('is empty when there is none, or it is damaged', () => {
    for (const raw of [null, '', '{', '{}', '[1,null]', '["lat=900&lon=1&place=Nowhere"]']) {
      expect(parseRecent(raw)).toEqual([]);
    }
  });

  it('keeps the good ones, named, four at most', () => {
    const raw = JSON.stringify([
      'lat=1&lon=1&place=A',
      'lat=2&lon=2',
      'lat=3&lon=3&place=C',
      ...Array.from({ length: 6 }, (_, i) => `lat=${i + 10}&lon=4&place=P${i}`),
    ]);
    expect(parseRecent(raw).map((p) => p.placeName)).toEqual(['A', 'C', 'P0', 'P1']);
  });
});

describe('otherPlaces', () => {
  it('leaves out the place shown now, and shows three', () => {
    const names = (now: Place) =>
      otherPlaces([NICE, PARIS, OSLO, ROME], now).map((p) => p.placeName);
    expect(names(PARIS)).toEqual(['Nice', 'Oslo', 'Rome']);
    expect(names(BERN)).toEqual(['Nice', 'Paris', 'Oslo']);
  });
});
