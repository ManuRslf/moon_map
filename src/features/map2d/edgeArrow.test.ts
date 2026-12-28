import { describe, expect, it } from 'vitest';
import { besidePlace, edgeArrow, keepClear, PLACE_ROOM } from './edgeArrow';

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
    expect(keepClear(pill, [{ left: 400, top: 0, right: 440, bottom: 300 }])).toEqual({
      left: 300,
      top: 70,
    });
  });

  it('moves left of the map’s buttons', () => {
    expect(keepClear(pill, [{ left: 340, top: 0, right: 390, bottom: 300 }])).toEqual({
      left: 252,
      top: 70,
    });
  });

  it('moves clear of the next thing it meets there', () => {
    expect(
      keepClear(pill, [
        { left: 340, top: 0, right: 390, bottom: 100 },
        { left: 260, top: 60, right: 310, bottom: 120 },
      ]),
    ).toEqual({ left: 172, top: 70 });
  });
});

describe('besidePlace', () => {
  const MAP = { left: 0, top: 0, right: 400, bottom: 600 };
  const place = { x: 200, y: 300 };
  const size = { width: 140, height: 44 };

  it('leaves an arrow far enough from the place where it is', () => {
    const pill = { left: 200 + PLACE_ROOM, top: 280, ...size };
    expect(besidePlace(pill, place, MAP)).toEqual({ left: 200 + PLACE_ROOM, top: 280 });
  });

  it('goes above or below the room the Moon needs, whichever is nearer', () => {
    // The place is over or under the arrow: its whole room has to be free.
    expect(besidePlace({ left: 150, top: 290, ...size }, place, MAP)).toEqual({
      left: 150,
      top: 300 + PLACE_ROOM,
    });
    expect(besidePlace({ left: 150, top: 260, ...size }, place, MAP)).toEqual({
      left: 150,
      top: 300 - PLACE_ROOM - size.height,
    });
  });

  it('goes less far when it is partly beside the place', () => {
    const beside = besidePlace({ left: 240, top: 290, ...size }, place, MAP);
    expect(beside?.top).toBeCloseTo(300 + Math.sqrt(PLACE_ROOM ** 2 - 40 ** 2), 6);
  });

  it('takes the other side when the nearer one is out of the map', () => {
    const low = { ...MAP, bottom: 400 };
    expect(besidePlace({ left: 150, top: 290, ...size }, place, low)).toEqual({
      left: 150,
      top: 300 - PLACE_ROOM - size.height,
    });
  });

  it('stays clear of the map’s buttons where it goes, and of the room again from there', () => {
    const buttons = { left: 340, top: 0, right: 390, bottom: 240 };
    const above = besidePlace({ left: 250, top: 250, ...size }, place, MAP, [buttons]);
    expect(above).toEqual({ left: 192, top: 300 - PLACE_ROOM - size.height });
  });

  it('goes beside the place on a map too low for above and below, on the side it leans to', () => {
    // A phone on its side, the sliders at the bottom.
    const low = { left: 0, top: 220, right: 700, bottom: 380 };
    expect(besidePlace({ left: 150, top: 290, ...size }, place, low)).toEqual({
      left: 200 + PLACE_ROOM,
      top: 290,
    });
    const middle = { x: 350, y: 300 };
    expect(besidePlace({ left: 260, top: 290, ...size }, middle, low)).toEqual({
      left: 350 - PLACE_ROOM - size.width,
      top: 290,
    });
    // Buttons there: the other side.
    const buttons = { left: 180, top: 220, right: 220, bottom: 380 };
    expect(besidePlace({ left: 260, top: 290, ...size }, middle, low, [buttons])).toEqual({
      left: 350 + PLACE_ROOM,
      top: 290,
    });
  });

  it('gives way when there is no room on any side', () => {
    const small = { ...MAP, top: 220, bottom: 380 };
    expect(besidePlace({ left: 150, top: 290, ...size }, place, small)).toBeNull();
  });
});
