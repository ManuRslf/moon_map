import { describe, expect, it } from 'vitest';
import { coverOf, insetsOf, paddingOf } from './mapCover';

describe('paddingOf', () => {
  it('is zero on every side when nothing covers the map', () => {
    expect(paddingOf({})).toEqual({ top: 0, left: 0, bottom: 0, right: 0 });
  });

  it('takes the largest cover per side, rounded, never negative', () => {
    expect(
      paddingOf({
        card: { side: 'right', px: 300.4 },
        other: { side: 'right', px: 420 },
        sheet: { side: 'bottom', px: 380.6 },
        bar: { side: 'top', px: -3 },
      }),
    ).toEqual({ top: 0, left: 0, bottom: 381, right: 420 });
  });

  it('counts what only floats over the map', () => {
    expect(paddingOf({ tapes: { side: 'bottom', px: 180, floating: true } }).bottom).toBe(180);
  });
});

describe('insetsOf', () => {
  it('leaves out what only floats: the credits stay in their corner beside it', () => {
    expect(
      insetsOf({
        tapes: { side: 'bottom', px: 180, floating: true },
        pill: { side: 'top', px: 60 },
      }),
    ).toEqual({ top: 60, left: 0, bottom: 0, right: 0 });
  });
});

describe('coverOf', () => {
  const viewport = { top: 0, right: 390, bottom: 844 };

  it('measures how far an element reaches in from each side', () => {
    expect(coverOf({ top: 500, left: 30, bottom: 700 }, 'bottom', viewport)).toBe(344);
    expect(coverOf({ top: 10, left: 30, bottom: 60 }, 'top', viewport)).toBe(60);
    expect(coverOf({ top: 10, left: 30, bottom: 60 }, 'right', viewport)).toBe(360);
  });

  it('is zero for an element entirely outside the map', () => {
    expect(coverOf({ top: 900, left: 0, bottom: 950 }, 'bottom', viewport)).toBe(0);
  });

  it('measures from the map’s own edge, not the window’s', () => {
    // The map inside a 16 px page margin.
    const frame = { top: 16, right: 600, bottom: 600 };
    expect(coverOf({ top: 32, left: 372, bottom: 400 }, 'top', frame)).toBe(384);
  });
});
