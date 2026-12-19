import { describe, expect, it } from 'vitest';
import { edgeArrow, keepClear } from './edgeArrow';

const RECT = { left: 0, top: 0, right: 400, bottom: 200 };

describe('edgeArrow', () => {
  it('is null for a target inside the rect', () => {
    expect(edgeArrow({ x: 390, y: 10 }, RECT, 24)).toBeNull();
  });

  it('points right from the right edge for a target far right', () => {
    const arrow = edgeArrow({ x: 5000, y: 100 }, RECT, 24);
    expect(arrow?.x).toBeCloseTo(376, 6);
    expect(arrow?.y).toBeCloseTo(100, 6);
    expect(arrow?.angleDeg).toBeCloseTo(90, 6);
    expect(arrow?.side).toBe('right');
  });

  it('points up from the top edge, the inset in from it', () => {
    const arrow = edgeArrow({ x: 200, y: -300 }, RECT, 24);
    expect(arrow?.x).toBeCloseTo(200, 6);
    expect(arrow?.y).toBeCloseTo(24, 6);
    expect(arrow?.angleDeg).toBeCloseTo(0, 6);
    expect(arrow?.side).toBe('top');
  });

  it('leaves by the corner of the inset rect when the target lies on its diagonal', () => {
    // From the centre (200, 100) towards the inset corner (24, 176): down and left.
    const arrow = edgeArrow({ x: 200 - 176 * 10, y: 100 + 76 * 10 }, RECT, 24);
    expect(arrow?.x).toBeCloseTo(24, 6);
    expect(arrow?.y).toBeCloseTo(176, 6);
    expect(arrow?.angleDeg).toBeCloseTo(180 + (Math.atan2(176, 76) * 180) / Math.PI, 6);
  });

  it('follows the line from the centre: a target up and to the right leaves by the right edge', () => {
    const arrow = edgeArrow({ x: 1000, y: -100 }, RECT, 0);
    // Slope from (200, 100): -200 / 800; at x = 400 → y = 100 - 50.
    expect(arrow?.x).toBeCloseTo(400, 6);
    expect(arrow?.y).toBeCloseTo(50, 6);
    expect(arrow?.side).toBe('right');
  });
});

describe('keepClear', () => {
  const pill = { left: 300, top: 70, width: 80, height: 40 };

  it('leaves a pill that touches nothing', () => {
    expect(keepClear(pill, [{ left: 400, top: 0, right: 440, bottom: 300, move: 'left' }])).toEqual(
      { left: 300, top: 70 },
    );
  });

  it('moves left of the map’s buttons', () => {
    expect(keepClear(pill, [{ left: 340, top: 0, right: 390, bottom: 300, move: 'left' }])).toEqual(
      { left: 252, top: 70 },
    );
  });

  it('moves below the verdict, then clear of the buttons it meets there', () => {
    expect(
      keepClear(pill, [
        { left: 100, top: 10, right: 350, bottom: 120, move: 'down' },
        { left: 340, top: 120, right: 390, bottom: 300, move: 'left' },
      ]),
    ).toEqual({ left: 252, top: 128 });
  });
});
