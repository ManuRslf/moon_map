import type { MoonIllumination } from '../../core/astro/phase';

/** The two calls drawMoon makes on a 2D canvas context (a real one fits). */
export interface MoonCanvas {
  createImageData(width: number, height: number): ImageData;
  putImageData(image: ImageData, dx: number, dy: number): void;
}

/** The app's Moon colour (#ece6d3), and the faint earthshine on the unlit part. */
const LIT = [236, 230, 211] as const;
const EARTHSHINE = [70, 76, 92] as const;
const EARTHSHINE_ALPHA = 0.14;
/** Slightly darker towards the edge, as the real Moon looks. */
const LIMB_DARKENING = 0.18;

const DEG = Math.PI / 180;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Draws the Moon as seen in the sky on a `size`×`size` canvas: the lit part as in the phase disk
 * (a half disc on the bright side closed by an elliptical terminator of half-width |1 − 2k|·R),
 * turned so the bright limb points `brightLimbDeg` clockwise from the sky's up. Pixel by pixel,
 * with edges softened over one pixel.
 */
export function drawMoon(
  ctx: MoonCanvas,
  size: number,
  illumination: MoonIllumination,
  brightLimbDeg: number,
): void {
  const image = ctx.createImageData(size, size);
  const radius = size / 2 - 1;
  const centre = size / 2;
  const terminator = 1 - 2 * illumination.illuminatedFraction;
  // Unit vector towards the bright limb, in canvas pixels (y grows downwards).
  const ux = Math.sin(brightLimbDeg * DEG);
  const uy = -Math.cos(brightLimbDeg * DEG);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = px + 0.5 - centre;
      const y = py + 0.5 - centre;
      const r = Math.hypot(x, y);
      const inside = clamp01(radius - r + 0.5);
      if (inside === 0) continue;
      const along = x * ux + y * uy; // towards the bright limb
      const across = -x * uy + y * ux;
      const halfChord = Math.sqrt(Math.max(0, radius * radius - across * across));
      const light = clamp01(along - terminator * halfChord + 0.5);
      const shade = 1 - LIMB_DARKENING * (1 - Math.sqrt(clamp01(1 - (r / radius) ** 2)));
      const i = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) {
        image.data[i + c] = light * (LIT[c] ?? 0) * shade + (1 - light) * (EARTHSHINE[c] ?? 0);
      }
      image.data[i + 3] = 255 * inside * (light + (1 - light) * EARTHSHINE_ALPHA);
    }
  }
  ctx.putImageData(image, 0, 0);
}
