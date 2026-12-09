import { describe, expect, it } from 'vitest';
import type { MoonEvent } from '../../core/astro/moonEvents';
import type { MoonSky } from '../shared/moonSkyAt';
import { PARIS, skyAt, TROMSO } from '../shared/testing/skyAt';
import { directions } from './directions';

describe('directions', () => {
  // Paris, 23 Dec 2026: Moonset 08:26, Moonrise 15:56 CET (Horizons: 08:27 / 15:57).
  const evening = skyAt(PARIS, '2026-12-23T20:00:00Z', 'Europe/Paris');

  it('Paris: the Moon now, then each rise and set, labelled in local time', () => {
    const list = directions(evening);
    expect(list.map((d) => [d.kind, d.label])).toEqual([
      ['moon', expect.stringMatching(/^Moon \d+\.\d° [NESW]{1,3}$/) as unknown],
      ['set', 'Moonset 08:26'],
      ['rise', 'Moonrise 15:56'],
    ]);
    expect(list[0]?.aboveHorizon).toBe(true);
    expect(list[0]?.azimuthDeg).toBe(evening.position.azimuthDeg);
    const [set, rise] = evening.day.events.filter((e) => e.kind !== 'transit');
    expect(list[1]?.azimuthDeg).toBe(set?.azimuthDeg);
    expect(list[2]?.azimuthDeg).toBe(rise?.azimuthDeg);
  });

  it('labels use the sky’s time zone', () => {
    const labels = directions({ ...evening, timeZone: 'UTC' }).map((d) => d.label);
    expect(labels.slice(1)).toEqual(['Moonset 07:26', 'Moonrise 14:56']);
  });

  it('Tromsø with the Moon up all day: the Moon only', () => {
    const sky = skyAt(TROMSO, '2027-01-19T12:00:00Z', 'Europe/Oslo');
    expect(sky.day.status).toBe('up-all-day');
    expect(directions(sky).map((d) => d.kind)).toEqual(['moon']);
  });

  it('a Moon below the horizon gives aboveHorizon: false', () => {
    const noon = skyAt(PARIS, '2026-12-23T12:00:00Z', 'Europe/Paris');
    expect(noon.position.altitudeDeg).toBeLessThan(0);
    expect(directions(noon)[0]?.aboveHorizon).toBe(false);
  });

  it('lists every rise and set of the day, never a transit', () => {
    const event = (kind: MoonEvent['kind'], iso: string, azimuthDeg: number): MoonEvent => ({
      kind,
      time: new Date(iso),
      azimuthDeg,
      altitudeDeg: kind === 'transit' ? 40 : -0.2,
    });
    const sky: MoonSky = {
      ...evening,
      day: {
        status: 'normal',
        events: [
          event('rise', '2026-12-23T00:10:00Z', 60),
          event('transit', '2026-12-23T06:00:00Z', 180),
          event('set', '2026-12-23T12:00:00Z', 300),
          event('rise', '2026-12-23T22:50:00Z', 62),
        ],
      },
    };
    expect(directions(sky).map((d) => [d.kind, d.label])).toEqual([
      ['moon', expect.any(String) as unknown],
      ['rise', 'Moonrise 01:10'],
      ['set', 'Moonset 13:00'],
      ['rise', 'Moonrise 23:50'],
    ]);
  });
});
