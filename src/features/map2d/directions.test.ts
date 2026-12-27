import { describe, expect, it } from 'vitest';
import { PARIS, skyAt, TROMSO } from '../shared/testing/skyAt';
import { directions, southIsFreer } from './directions';

describe('directions', () => {
  // Paris, 23 Dec 2026, 21:00 CET: that day's set (08:26) and rise (15:56) are behind; the next
  // ones are on the 24th (Horizons: 09:29 and 17:14 CET).
  const evening = skyAt(PARIS, '2026-12-23T20:00:00Z', 'Europe/Paris');

  it('Paris: the Moon now, then the next rise and set, with the weekday when it is another day', () => {
    const list = directions(evening);
    expect(list.map((d) => [d.kind, d.label])).toEqual([
      ['moon', expect.stringMatching(/^Moon \d+\.\d° [NESW]{1,3}$/) as unknown],
      ['set', 'Moonset Thu 09:29'],
      ['rise', 'Moonrise Thu 17:14'],
    ]);
    expect(list[0]?.aboveHorizon).toBe(true);
    expect(list[0]?.azimuthDeg).toBe(evening.position.azimuthDeg);
    expect(list.slice(1).map((d) => d.azimuthDeg)).toEqual(evening.next.map((e) => e.azimuthDeg));
  });

  it('leaves the weekday out for one later the same day', () => {
    const noon = directions(skyAt(PARIS, '2026-12-23T11:00:00Z', 'Europe/Paris'));
    expect(noon.map((d) => d.label).slice(1)).toEqual(['Moonrise 15:56', 'Moonset Thu 09:29']);
  });

  it('labels use the sky’s time zone', () => {
    const labels = directions({ ...evening, timeZone: 'UTC' }).map((d) => d.label);
    expect(labels.slice(1)).toEqual(['Moonset Thu 08:29', 'Moonrise Thu 16:14']);
  });

  it('Tromsø with the Moon up for days: the Moon only', () => {
    const sky = skyAt(TROMSO, '2027-01-19T12:00:00Z', 'Europe/Oslo');
    expect(sky.next).toEqual([]);
    expect(directions(sky).map((d) => d.kind)).toEqual(['moon']);
  });

  it('a Moon below the horizon gives aboveHorizon: false', () => {
    const noon = skyAt(PARIS, '2026-12-23T12:00:00Z', 'Europe/Paris');
    expect(noon.position.altitudeDeg).toBeLessThan(0);
    expect(directions(noon)[0]?.aboveHorizon).toBe(false);
  });

  it.each([true, false])(
    'it is up from the moonrise to the moonset named here, not from its middle on (refraction %s)',
    (refraction) => {
      const upAt = (instant: string) =>
        directions(skyAt(PARIS, instant, 'Europe/Paris', refraction))[0]?.aboveHorizon;
      // Moonrise 15:56, then Moonset 09:29.
      expect(upAt('2026-12-23T14:55:00Z')).toBe(false);
      expect(upAt('2026-12-23T14:57:00Z')).toBe(true);
      expect(upAt('2026-12-24T08:28:00Z')).toBe(true);
      expect(upAt('2026-12-24T08:30:00Z')).toBe(false);
    },
  );

  it('the Moon up for days is up', () => {
    const sky = skyAt(TROMSO, '2027-01-19T12:00:00Z', 'Europe/Oslo');
    expect(directions(sky)[0]?.aboveHorizon).toBe(true);
  });
});

describe('southIsFreer', () => {
  it.each([
    ['a winter Moon rises and sets in the north', [105, 62, 298], true],
    ['a summer Moon rises and sets in the south', [170, 128, 232], false],
    ['a line just across north', [359, 90], true],
    ['no line at all', [], false],
  ])('%s', (_, azimuths, expected) => {
    expect(southIsFreer(azimuths)).toBe(expected);
  });
});
