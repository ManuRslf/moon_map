import { describe, expect, it } from 'vitest';
import { isFoggy, onlyThinClouds, weatherOf } from './obstacles';
import type { Layers } from './types';

/** An hour with no cloud, no rain and a wide view, except for what is given. */
const layers = (changed: Partial<Layers> = {}): Layers => ({
  low: 0,
  mid: 0,
  high: 0,
  rainMm: 0,
  visibilityM: 24_000,
  code: 0,
  ...changed,
});

describe('weatherOf', () => {
  it.each([
    [0, null],
    [3, null],
    [44, null],
    [45, 'fog'],
    [48, 'fog'],
    [51, 'rain'],
    [67, 'rain'],
    [71, 'snow'],
    [77, 'snow'],
    [80, 'rain'],
    [82, 'rain'],
    [85, 'snow'],
    [86, 'snow'],
    [95, 'storm'],
    [99, 'storm'],
    [null, null],
  ] as const)('reads code %s as %s', (code, weather) => {
    expect(weatherOf(code)).toBe(weather);
  });
});

describe('isFoggy', () => {
  it('is fog when the forecast says so, or when one sees less than 1 km', () => {
    expect(isFoggy(layers({ code: 45 }))).toBe(true);
    expect(isFoggy(layers({ visibilityM: 999 }))).toBe(true);
    expect(isFoggy(layers({ visibilityM: 999, code: null }))).toBe(true);
    expect(isFoggy(layers({ visibilityM: 1000 }))).toBe(false);
    expect(isFoggy(layers({ visibilityM: null }))).toBe(false);
  });

  it('is not fog when heavy snow or rain hides the view', () => {
    expect(isFoggy(layers({ visibilityM: 400, code: 75 }))).toBe(false);
    expect(isFoggy(layers({ visibilityM: 400, code: 65 }))).toBe(false);
  });
});

describe('onlyThinClouds', () => {
  it('needs clouds high up, and hardly any below', () => {
    expect(onlyThinClouds(layers({ high: 30 }))).toBe(true);
    expect(onlyThinClouds(layers({ high: 100, low: 29, mid: 29 }))).toBe(true);
    expect(onlyThinClouds(layers({ high: 29 }))).toBe(false);
    expect(onlyThinClouds(layers({ high: 100, low: 30 }))).toBe(false);
    expect(onlyThinClouds(layers({ high: 100, mid: 30 }))).toBe(false);
  });

  it('does not guess a layer the forecast lacks, and rain never falls from thin clouds', () => {
    expect(onlyThinClouds(layers({ high: 100, low: null }))).toBe(false);
    expect(onlyThinClouds(layers({ high: 100, mid: null }))).toBe(false);
    expect(onlyThinClouds(layers({ high: null }))).toBe(false);
    expect(onlyThinClouds(layers({ high: 100, code: 61 }))).toBe(false);
  });
});
