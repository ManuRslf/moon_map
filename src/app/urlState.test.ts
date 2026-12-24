import { describe, expect, it } from 'vitest';
import {
  parsePlace,
  parseUrlState,
  roundObserver,
  serializePlace,
  serializeUrlState,
  type UrlState,
} from './urlState';

const defaults: UrlState = {
  observer: { latitude: 51.4779, longitude: -0.0015, elevationM: 46 },
  placeName: 'Royal Observatory Greenwich',
  elevationKnown: true,
  placeChosen: false,
  instant: new Date('2026-12-08T20:00:00Z'),
  refraction: true,
};

const paris: UrlState = {
  observer: { latitude: 48.8566, longitude: 2.3522, elevationM: 35 },
  placeName: 'Paris, Île-de-France, France',
  elevationKnown: true,
  placeChosen: true,
  instant: new Date('2026-12-23T22:00:00Z'),
  refraction: false,
};

describe('serializeUrlState / parseUrlState', () => {
  it('round-trips a full state', () => {
    const search = serializeUrlState(paris);
    expect(parseUrlState(search, defaults)).toEqual({ state: paris, invalid: [] });
  });

  it('writes compact, readable params', () => {
    const params = new URLSearchParams(
      serializeUrlState({
        ...paris,
        observer: { latitude: 48.856612345, longitude: 2.35222, elevationM: 35.4 },
      }),
    );
    expect(params.get('lat')).toBe('48.85661');
    expect(params.get('lon')).toBe('2.35222');
    expect(params.get('elev')).toBe('35');
    expect(params.get('t')).toBe('2026-12-23T22:00:00Z');
    expect(params.get('refr')).toBe('0');
    expect(params.get('place')).toBe('Paris, Île-de-France, France');
  });

  it('uses defaults and reports nothing when the URL is empty', () => {
    expect(parseUrlState('', defaults)).toEqual({ state: defaults, invalid: [] });
  });

  it('replaces an invalid latitude with the default place and reports it', () => {
    const r = parseUrlState('?lat=999&lon=2.35&elev=35', defaults);
    expect(r.state.observer).toEqual(defaults.observer);
    expect(r.state.placeName).toBe(defaults.placeName);
    expect(r.invalid).toEqual(['lat']);
  });

  it('treats a lone coordinate as invalid (lat without lon)', () => {
    const r = parseUrlState('?lat=48.85', defaults);
    expect(r.state.observer).toEqual(defaults.observer);
    expect(r.invalid).toEqual(['lon']);
  });

  it('replaces an unparseable time with the default instant and reports it', () => {
    const r = parseUrlState('?t=garbage', defaults);
    expect(r.state.instant).toEqual(defaults.instant);
    expect(r.invalid).toEqual(['t']);
  });

  it('rejects times without an explicit UTC offset (ambiguous)', () => {
    expect(parseUrlState('?t=2026-12-23T22:00', defaults).invalid).toEqual(['t']);
  });

  it('accepts below-sea-level elevations but bounds them to [-500, 9000] m', () => {
    expect(parseUrlState('?lat=31.5&lon=35.5&elev=-427', defaults).state.observer.elevationM).toBe(
      -427,
    );
    expect(parseUrlState('?lat=31.5&lon=35.5&elev=12000', defaults).invalid).toEqual(['elev']);
  });

  it('marks the elevation unknown (sea level meanwhile) when coordinates come without elev', () => {
    const r = parseUrlState('?lat=48.8566&lon=2.3522', defaults);
    expect(r.state.observer).toEqual({ latitude: 48.8566, longitude: 2.3522, elevationM: 0 });
    expect(r.state.elevationKnown).toBe(false);
    expect(r.state.placeName).toBeNull();
  });

  it('leaves elev out while the elevation is unknown, so a shared link stays "unknown"', () => {
    const unknown = {
      ...paris,
      observer: { ...paris.observer, elevationM: 0 },
      elevationKnown: false,
    };
    const search = serializeUrlState(unknown);
    expect(new URLSearchParams(search).has('elev')).toBe(false);
    expect(parseUrlState(search, defaults).state).toEqual(unknown);
  });

  it('parses refr=1/0 and reports other values', () => {
    expect(parseUrlState('?refr=1', { ...defaults, refraction: false }).state.refraction).toBe(
      true,
    );
    expect(parseUrlState('?refr=0', defaults).state.refraction).toBe(false);
    expect(parseUrlState('?refr=yes', defaults).invalid).toEqual(['refr']);
  });

  it('decodes the place name and caps its length', () => {
    expect(
      parseUrlState('?lat=1&lon=2&elev=3&place=S%C3%A3o%20Paulo', defaults).state.placeName,
    ).toBe('São Paulo');
    expect(parseUrlState(`?lat=1&lon=2&elev=3&place=${'x'.repeat(300)}`, defaults).invalid).toEqual(
      ['place'],
    );
  });
});

describe('a place nobody chose', () => {
  it('stays out of the address, so that the next visit still asks for one', () => {
    const params = new URLSearchParams(serializeUrlState(defaults));
    expect([...params.keys()]).toEqual(['t', 'refr']);
  });

  it('is chosen once the address gives coordinates', () => {
    expect(parseUrlState('?lat=48.8566&lon=2.3522', defaults).state.placeChosen).toBe(true);
    expect(parseUrlState('?t=2026-12-23T22:00:00Z', defaults).state.placeChosen).toBe(false);
    expect(parseUrlState('?lat=999&lon=2', defaults).state.placeChosen).toBe(false);
  });
});

describe('serializePlace / parsePlace', () => {
  const { observer, placeName, elevationKnown, placeChosen } = paris;

  it('remembers the place alone', () => {
    const raw = serializePlace(paris);
    expect([...new URLSearchParams(raw).keys()]).toEqual(['place', 'lat', 'lon', 'elev']);
    expect(parsePlace(raw)).toEqual({ observer, placeName, elevationKnown, placeChosen });
  });

  it('keeps an unnamed place and an unknown elevation as they are', () => {
    const unnamed = { ...paris, placeName: null, elevationKnown: false };
    expect(parsePlace(serializePlace(unnamed))).toEqual({
      observer: { ...observer, elevationM: 0 },
      placeName: null,
      elevationKnown: false,
      placeChosen: true,
    });
  });

  it('is null for nothing stored, or anything damaged', () => {
    for (const raw of [null, '', 'garbage', 'lat=999&lon=2', 'lat=48', 'lat=1&lon=2&elev=x']) {
      expect(parsePlace(raw)).toBeNull();
    }
  });
});

describe('roundObserver', () => {
  it('keeps exactly the precision the URL keeps (5 decimals, whole metres)', () => {
    const rounded = roundObserver({ latitude: 48.8534951, longitude: 2.3483915, elevationM: 35.6 });
    expect(rounded).toEqual({ latitude: 48.8535, longitude: 2.34839, elevationM: 36 });
    const search = serializeUrlState({ ...paris, observer: rounded });
    expect(parseUrlState(search, defaults).state.observer).toEqual(rounded);
  });

  it('is applied to coordinates read from a link with more digits', () => {
    const { state } = parseUrlState('?lat=48.853495123&lon=2.348391&elev=35.6', defaults);
    expect(state.observer).toEqual({ latitude: 48.8535, longitude: 2.34839, elevationM: 36 });
  });
});
