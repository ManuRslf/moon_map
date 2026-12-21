import { describe, expect, it } from 'vitest';
import type { MoonIllumination } from '../../core/astro/phase';
import { drawMoon, type MoonCanvas } from './moonTexture';

const SIZE = 64;

/** The two canvas calls drawMoon makes, on plain arrays: Node has no canvas. */
function fakeCanvas(): MoonCanvas & { pixel: (x: number, y: number) => number[] } {
  let drawn: Uint8ClampedArray | null = null;
  return {
    createImageData: (w, h) => ({
      data: new Uint8ClampedArray(w * h * 4),
      width: w,
      height: h,
      colorSpace: 'srgb',
    }),
    putImageData: (image) => {
      drawn = image.data;
    },
    pixel(x, y) {
      if (!drawn) throw new Error('nothing drawn');
      const i = (Math.floor(y) * SIZE + Math.floor(x)) * 4;
      return Array.from(drawn.slice(i, i + 4));
    },
  };
}

function lit(fraction: number): MoonIllumination {
  return {
    illuminatedFraction: fraction,
    phaseAngleDeg: 0,
    elongationLonDeg: 0,
    phaseName: 'full',
    waxing: true,
  };
}

function isBright([r, , , a]: number[]): boolean {
  return (r ?? 0) > 180 && (a ?? 0) > 200;
}

const C = SIZE / 2;
const HALF_RADIUS = SIZE / 4;

describe('drawMoon', () => {
  it('lights the whole disc at full Moon, and nothing outside it', () => {
    const canvas = fakeCanvas();
    drawMoon(canvas, SIZE, lit(1), 90);
    expect(isBright(canvas.pixel(C, C))).toBe(true);
    expect(isBright(canvas.pixel(C - HALF_RADIUS, C))).toBe(true);
    expect(canvas.pixel(1, 1)[3]).toBe(0);
  });

  it('leaves the disc dark at new Moon', () => {
    const canvas = fakeCanvas();
    drawMoon(canvas, SIZE, lit(0), 90);
    expect(isBright(canvas.pixel(C, C))).toBe(false);
    expect(isBright(canvas.pixel(C + HALF_RADIUS, C))).toBe(false);
  });

  it('lights the half on the bright-limb side at quarter Moon', () => {
    const cases: [number, [number, number], [number, number]][] = [
      [90, [C + HALF_RADIUS, C], [C - HALF_RADIUS, C]], // lit side to the right
      [270, [C - HALF_RADIUS, C], [C + HALF_RADIUS, C]], // to the left
      [0, [C, C - HALF_RADIUS], [C, C + HALF_RADIUS]], // up
      [180, [C, C + HALF_RADIUS], [C, C - HALF_RADIUS]], // down
    ];
    for (const [limb, [litX, litY], [darkX, darkY]] of cases) {
      const canvas = fakeCanvas();
      drawMoon(canvas, SIZE, lit(0.5), limb);
      expect(isBright(canvas.pixel(litX, litY)), `lit at ${limb}`).toBe(true);
      expect(isBright(canvas.pixel(darkX, darkY)), `dark at ${limb}`).toBe(false);
    }
  });

  it('draws a thin crescent: lit at the limb, dark at the centre', () => {
    const canvas = fakeCanvas();
    drawMoon(canvas, SIZE, lit(0.1), 90);
    expect(isBright(canvas.pixel(C + SIZE / 2 - 4, C))).toBe(true);
    expect(isBright(canvas.pixel(C, C))).toBe(false);
  });
});
