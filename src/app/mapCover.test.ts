import { describe, expect, it } from 'vitest';
import { coverOf, paddingOf } from './mapCover';

describe('paddingOf', () => {
  it('is zero on every side when nothing covers the map', () => {
    expect(paddingOf({})).toEqual({ top: 0, left: 0, bottom: 0, right: 0 });
  });

  it('takes the largest cover per side, rounded, never negative', () => {
    expect(
      paddingOf({
        card: { side: 'left', px: 300.4 },
        place: { side: 'left', px: 420 },
        sheet: { side: 'bottom', px: 380.6 },
        bar: { side: 'top', px: -3 },
      }),
    ).toEqual({ top: 0, left: 420, bottom: 381, right: 0 });
  });
});

describe('coverOf', () => {
  const viewport = { top: 0, left: 0, bottom: 844 };

  it('measures how far an element reaches in from each side', () => {
    expect(coverOf({ top: 500, right: 330, bottom: 700 }, 'bottom', viewport)).toBe(344);
    expect(coverOf({ top: 10, right: 330, bottom: 60 }, 'top', viewport)).toBe(60);
  });

  it('is zero for an element entirely outside the map', () => {
    expect(coverOf({ top: 900, right: 0, bottom: 950 }, 'bottom', viewport)).toBe(0);
  });

  it('measures from the map’s own edge, not the window’s', () => {
    // The map inside a 16 px page margin.
    const frame = { top: 16, left: 16, bottom: 600 };
    expect(coverOf({ top: 32, right: 372, bottom: 400 }, 'left', frame)).toBe(356);
  });
});
