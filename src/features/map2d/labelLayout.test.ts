import { describe, expect, it } from 'vitest';
import type { Rect } from './freeRect';
import { boxAround, layOut, meets, ringPx } from './labelLayout';

const FREE: Rect = { left: 0, top: 0, right: 400, bottom: 300 };
const LABEL = { width: 120, height: 24 };

describe('layOut', () => {
  it('puts each label at the first of its places when nothing is in the way', () => {
    const placed = layOut(FREE, [], [{ size: LABEL, places: [{ x: 200, y: 100 }] }]);
    expect(placed).toEqual([{ index: 0, shift: 0, lift: 0 }]);
  });

  it('slides a label along the edge that would cut it, a margin away', () => {
    const places = [{ x: 30, y: 100 }];
    expect(layOut(FREE, [], [{ size: LABEL, places }])).toEqual([{ index: 0, shift: 38, lift: 0 }]);
    const right = [{ x: 390, y: 100 }];
    expect(layOut(FREE, [], [{ size: LABEL, places: right }])).toEqual([
      { index: 0, shift: -58, lift: 0 },
    ]);
  });

  it('never covers what is already there: it slides beside it', () => {
    const buttons = { left: 350, top: 0, right: 400, bottom: 200 };
    const placed = layOut(FREE, [buttons], [{ size: LABEL, places: [{ x: 330, y: 100 }] }]);
    const box = boxAround({ x: 330 + (placed[0]?.shift ?? 0), y: 100 }, LABEL);
    expect(meets(box, buttons)).toBe(false);
    // Beside them, not across the map.
    expect(box.right).toBeGreaterThan(335);
  });

  it('rises or sinks a little to clear the Moon, still touching its line', () => {
    const wide = { left: 0, top: 104, right: 400, bottom: 160 };
    const places = [{ x: 200, y: 100 }];
    expect(layOut(FREE, [wide], [{ size: LABEL, places }])).toEqual([
      { index: 0, shift: 0, lift: -12 },
    ]);
    const above = { left: 0, top: 40, right: 400, bottom: 96 };
    expect(layOut(FREE, [above], [{ size: LABEL, places }])).toEqual([
      { index: 0, shift: 0, lift: 12 },
    ]);
  });

  it('takes its next place when sliding would lose its line', () => {
    const moon = { left: 150, top: 80, right: 250, bottom: 120 };
    const places = [
      { x: 200, y: 100 },
      { x: 200, y: 160 },
    ];
    expect(layOut(FREE, [moon], [{ size: LABEL, places }])).toEqual([
      { index: 1, shift: 0, lift: 0 },
    ]);
  });

  it('two labels wanting the same spot do not cover each other', () => {
    const places = [
      { x: 200, y: 100 },
      { x: 200, y: 130 },
    ];
    const wanted = { size: LABEL, places };
    expect(layOut(FREE, [], [wanted, wanted])).toEqual([
      { index: 0, shift: 0, lift: 0 },
      { index: 1, shift: 0, lift: 0 },
    ]);
  });

  it('leaves a label out when no place is free, and one out of the free map', () => {
    const all = [{ left: 0, top: 0, right: 400, bottom: 300 }];
    expect(layOut(FREE, all, [{ size: LABEL, places: [{ x: 200, y: 100 }] }])).toEqual([null]);
    expect(layOut(FREE, [], [{ size: LABEL, places: [{ x: 200, y: 310 }] }])).toEqual([null]);
    expect(layOut(FREE, [], [{ size: LABEL, places: [{ x: 700, y: 100 }] }])).toEqual([null]);
  });

  it('a label that must stay on its line does not slide', () => {
    const buttons = { left: 350, top: 0, right: 400, bottom: 200 };
    const places = [
      { x: 340, y: 100 },
      { x: 320, y: 100 },
    ];
    const moon = { size: { width: 44, height: 44 }, places, onLine: true };
    expect(layOut(FREE, [buttons], [moon])).toEqual([{ index: 1, shift: 0, lift: 0 }]);
  });
});

describe('ringPx', () => {
  it('is 70 % of the way to the nearest edge of the free map', () => {
    expect(ringPx({ x: 200, y: 150 }, FREE)).toBeCloseTo(105, 9);
    expect(ringPx({ x: 100, y: 150 }, FREE)).toBeCloseTo(70, 9);
  });

  it('is never so short that the Moon would sit on the place', () => {
    expect(ringPx({ x: 200, y: 295 }, FREE)).toBe(56);
    expect(ringPx({ x: -500, y: 150 }, FREE)).toBe(56);
  });
});
