/* eslint-disable @typescript-eslint/no-non-null-assertion -- Every index below is inside its array
   by construction, and these loops run for each pixel: `?? 0` would hide a wrong index as a
   plausible value, and a shared checked reader makes the drawing four times slower. */

/**
 * Clouds drawn from a forecast of how much of the sky they cover. The shapes are invented (layered
 * noise, fixed to the world, so they stay put while the map moves); their extent is not: where the
 * forecast says 70%, they cover 70% of the map.
 */

/** A rectangle of the Web Mercator world as an image: its corner, and one pixel's size there. */
export interface Region {
  x: number;
  y: number;
  step: number;
  width: number;
  height: number;
}

export interface CloudField {
  width: number;
  height: number;
  /** Each pixel's rank among all the noise, 0–65535: a cover of c% paints the top c%. */
  level: Uint16Array;
  /** Light from the upper left on the shapes: 0 in the shade, 255 facing it. */
  light: Uint8ClampedArray;
}

/** Size of the shapes in screen pixels: larger, so softer, once the map is down to a city. */
export const CITY_ZOOM = 9;
const featurePx = (zoom: number) => (zoom > CITY_ZOOM ? 340 : 190);
const MAP_WORLD_PX = 512;
const LEVELS = 65_535;
const MAX_LIGHT = 255;

// Gradient noise: a random direction at each grid corner, blended smoothly in between.
const DIRECTIONS = 256;
const GX = Float64Array.from({ length: DIRECTIONS }, (_, k) =>
  Math.cos((2 * Math.PI * k) / DIRECTIONS),
);
const GY = Float64Array.from({ length: DIRECTIONS }, (_, k) =>
  Math.sin((2 * Math.PI * k) / DIRECTIONS),
);

function directionAt(i: number, j: number): number {
  let h = Math.imul(i, 374_761_393) ^ Math.imul(j, 668_265_263);
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return (h ^ (h >>> 16)) >>> 24;
}

const slope = (i: number, j: number, dx: number, dy: number) => {
  const k = directionAt(i, j);
  return GX[k]! * dx + GY[k]! * dy;
};
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** 0 to 1, around 0.5; its bumps are about 1 apart. */
function noise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const dx = x - i;
  const dy = y - j;
  const u = ease(dx);
  const v = ease(dy);
  const top = slope(i, j, dx, dy) * (1 - u) + slope(i + 1, j, dx - 1, dy) * u;
  const bottom = slope(i, j + 1, dx, dy - 1) * (1 - u) + slope(i + 1, j + 1, dx - 1, dy - 1) * u;
  return Math.max(0, Math.min(1, 0.5 + 0.72 * (top * (1 - v) + bottom * v)));
}

/** Rounded tops with sharp creases between them: what makes the shapes puffy. */
const puffs = (x: number, y: number) => 1 - Math.abs(2 * noise(x, y) - 1);

/** Large shapes, bent by slower noise, with puffs and finer and finer detail on top. 0 to 1. */
function shape(x: number, y: number): number {
  const u = x + 0.45 * noise(0.8 * x + 9, 0.8 * y);
  const v = 1.12 * y + 0.45 * noise(0.8 * x, 0.8 * y + 31);
  return (
    0.5 * noise(u, v) +
    0.22 * puffs(1.9 * u + 5.3, 1.9 * v + 0.7) +
    0.14 * puffs(3.9 * u + 0.4, 3.9 * v + 7.6) +
    0.08 * noise(8.1 * u + 3, 8.1 * v) +
    0.04 * noise(16 * u, 16 * v)
  );
}

const BINS = 1024;
let ranks: Float32Array | undefined;

/** The share of all noise below each of `BINS` values, counted once over a large sample. */
function rankTable(): Float32Array {
  if (ranks) return ranks;
  const counts = new Float32Array(BINS + 1);
  const side = 400;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const bin = Math.floor(shape(i * 0.29 + 0.1, j * 0.29 + 0.1) * BINS);
      counts[bin] = counts[bin]! + 1;
    }
  }
  const table = new Float32Array(BINS + 2);
  for (let k = 0; k <= BINS; k++) table[k + 1] = table[k]! + counts[k]! / side ** 2;
  return (ranks = table);
}

/** Is the picture as wide as the world, give or take a pixel? */
const isWorld = ({ width, step }: Pick<Region, 'width' | 'step'>) => width * step > 1 - 2 * step;
const mix = (a: number, b: number, share: number) => a + (b - a) * share;

/** Faded or joined edges, as a share of the picture's side. */
const FADE = 0.1;

/** The noise for a region of the world at a map zoom: the slow part, needed once per view. */
export function cloudField({ x, y, step, width, height }: Region, zoom: number): CloudField {
  const table = rankTable();
  // Whole zooms only, so that a small zoom keeps the shapes.
  const scale = (MAP_WORLD_PX * 2 ** Math.round(zoom)) / featurePx(zoom);
  const values = new Float32Array(width * height);
  // The whole world: its two ends meet, so the last columns blend into what comes before the first.
  const joined = isWorld({ width, step }) ? Math.round(FADE * width) : 0;
  for (let row = 0, k = 0; row < height; row++) {
    const v = (y + row * step) * scale;
    for (let column = 0; column < width; column++, k++) {
      const at = x + column * step;
      values[k] = shape(at * scale, v);
      const share = (column + 1 - (width - joined)) / joined;
      if (share > 0) values[k] = mix(values[k]!, shape((at - width * step) * scale, v), share);
    }
  }
  const level = new Uint16Array(width * height);
  for (let k = 0; k < level.length; k++) {
    const position = values[k]! * BINS;
    const bin = Math.floor(position);
    const low = table[bin]!;
    const rank = low + (table[bin + 1]! - low) * (position - bin);
    level[k] = Math.round(LEVELS * Math.min(1, rank));
  }
  return { width, height, level, light: relief(level, width, height, 1 / (step * scale)) };
}

/** Each value's mean with those up to `reach` before and after it, along rows `stride` apart. */
function smooth(
  from: ArrayLike<number>,
  to: Float32Array,
  [count, stride]: [number, number],
  [lines, lineStride]: [number, number],
  reach: number,
): void {
  for (let line = 0; line < lines; line++) {
    const start = line * lineStride;
    const at = (n: number) => from[start + Math.max(0, Math.min(count - 1, n)) * stride]!;
    let sum = 0;
    for (let n = -reach; n <= reach; n++) sum += at(n);
    for (let n = 0; n < count; n++) {
      to[start + n * stride] = sum / (2 * reach + 1);
      sum += at(n + reach + 1) - at(n - reach);
    }
  }
}

/** Light on flat ground, and how much the large shapes and the small ones change it. */
const FLAT = 0.36;
const LARGE = 1.4;
const SMALL = 0.9;

/**
 * How much light from the upper left falls on each pixel, taking `level` as a height: slopes
 * facing it are lit, those facing away in the shade. From the upper left because the eye expects
 * light from above, and sees hollows for bumps otherwise. On large shapes for volume, and on
 * small ones for texture. `feature` is the size of the shapes in pixels.
 */
function relief(
  level: Uint16Array,
  width: number,
  height: number,
  feature: number,
): Uint8ClampedArray {
  const px = (share: number) => Math.max(1, Math.round(share * feature));
  const rows = new Float32Array(level.length);
  const large = new Float32Array(level.length);
  smooth(level, rows, [width, 1], [height, width], px(0.05));
  smooth(rows, large, [height, width], [width, 1], px(0.05));
  const [smallX, smallY, largeX, largeY] = [px(0.021), px(0.032), px(0.075), px(0.095)];
  const light = new Uint8ClampedArray(level.length);
  const clamp = (n: number, size: number) => Math.max(0, Math.min(size - 1, n));
  for (let y = 0, k = 0; y < height; y++) {
    const smallUp = clamp(y - smallY, height) * width;
    const smallDown = clamp(y + smallY, height) * width;
    const largeUp = clamp(y - largeY, height) * width;
    const largeDown = clamp(y + largeY, height) * width;
    for (let x = 0; x < width; x++, k++) {
      // Higher towards the lower right: facing the light.
      const small =
        level[smallDown + clamp(x + smallX, width)]! - level[smallUp + clamp(x - smallX, width)]!;
      const big =
        large[largeDown + clamp(x + largeX, width)]! - large[largeUp + clamp(x - largeX, width)]!;
      light[k] = MAX_LIGHT * (FLAT + (SMALL * small + LARGE * big) / LEVELS);
    }
  }
  return light;
}

/** Weights of the four points around a position `t` (0–1) past the second: a cubic B-spline. */
const spline = (t: number): [number, number, number, number] => [
  (1 - t) ** 3 / 6,
  (3 * t ** 3 - 6 * t * t + 4) / 6,
  (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6,
  t ** 3 / 6,
];

/** The forecast points: cloud cover (percent, NaN where unknown) in rows from (x, y). */
export interface CoverGrid {
  x: number;
  y: number;
  step: number;
  columns: number;
  rows: number;
  cover: Float32Array;
}

/**
 * The cloud cover at each pixel, blended smoothly between the points. An unknown point counts as
 * the mean of the known ones; with none known, every pixel is NaN.
 */
export function spreadCover(region: Region, grid: CoverGrid): Float32Array {
  const { width, height } = region;
  const { columns, rows } = grid;
  let sum = 0;
  let known = 0;
  for (const value of grid.cover) {
    if (Number.isNaN(value)) continue;
    sum += value;
    known++;
  }
  const mean = sum / known; // NaN when none is known
  const at = (row: number, column: number) => {
    const inside =
      Math.max(0, Math.min(rows - 1, row)) * columns + Math.max(0, Math.min(columns - 1, column));
    const value = grid.cover[inside]!;
    return Number.isNaN(value) ? mean : value;
  };

  const perPixel = region.step / grid.step;
  const firstColumn = (region.x - grid.x) / grid.step;
  const firstRow = (region.y - grid.y) / grid.step;
  const out = new Float32Array(width * height);
  // One extra column on each side, for the spline.
  const line = new Float32Array(columns + 3);
  for (let y = 0, k = 0; y < height; y++) {
    const position = firstRow + y * perPixel;
    const row = Math.floor(position);
    const [a, b, c, d] = spline(position - row);
    for (let n = 0; n < line.length; n++) {
      line[n] =
        a * at(row - 1, n - 1) +
        b * at(row, n - 1) +
        c * at(row + 1, n - 1) +
        d * at(row + 2, n - 1);
    }
    for (let x = 0; x < width; x++, k++) {
      const along = Math.max(0, Math.min(columns - 1, firstColumn + x * perPixel));
      const column = Math.floor(along);
      const t = along - column;
      const s = 1 - t;
      const t2 = t * t;
      const t3 = t2 * t;
      out[k] =
        (s * s * s * line[column]! +
          (3 * t3 - 6 * t2 + 4) * line[column + 1]! +
          (-3 * t3 + 3 * t2 + 3 * t + 1) * line[column + 2]! +
          t3 * line[column + 3]!) /
        6;
    }
  }
  return out;
}

/** Width of a cloud's soft edge, as a share of all noise. */
const SOFT = 0.34;

/** Clouds at night: from the shade to the light. The shade still shows on a near-black map. */
const SHADE = [26, 30, 41] as const;
const LIT = [98, 106, 126] as const;
/** How opaque a thin cloud is, and how much more a thick one. */
const THIN = 0.45;
const THICK = 0.35;

/**
 * Colours the clouds into `out` (RGBA): the top `cover` percent of the field, soft at the edges,
 * thicker inside, lit from the upper left. `opacity` (0–1) thins them all.
 */
export function paintClouds(
  { level, light }: CloudField,
  cover: Float32Array,
  out: Uint8ClampedArray,
  opacity: number,
): void {
  for (let k = 0, o = 0; k < level.length; k++, o += 4) {
    const share = cover[k]! / 100;
    // NaN (no forecast) fails every comparison: nothing is painted.
    if (!(share > 0.005)) {
      out[o + 3] = 0;
      continue;
    }
    const rank = level[k]! / LEVELS;
    const over = rank - (1 - share);
    // The soft edge narrows towards 0 and 100%, so that clear is clear and overcast is overcast.
    const soft = Math.min(SOFT, 0.04 + 2 * share, 0.04 + 2 * (1 - share));
    const edge = Math.max(0, Math.min(1, over / soft + 0.5));
    if (edge === 0) {
      out[o + 3] = 0;
      continue;
    }
    const body = edge * edge * (3 - 2 * edge);
    const thick = Math.max(0, Math.min(1, over / Math.max(0.2, share)));
    const lit = Math.min(1, light[k]! / MAX_LIGHT + 0.12 * thick);
    out[o] = SHADE[0] + (LIT[0] - SHADE[0]) * lit;
    out[o + 1] = SHADE[1] + (LIT[1] - SHADE[1]) * lit;
    out[o + 2] = SHADE[2] + (LIT[2] - SHADE[2]) * lit;
    out[o + 3] = 255 * opacity * body * (THIN + THICK * thick);
  }
}

/**
 * Fades the outer `edge` pixels to nothing, so that a moving map never shows where clouds end. Not
 * on the sides where there is nothing beyond.
 */
export function fadeEdges(
  out: Uint8ClampedArray,
  width: number,
  height: number,
  edge: number,
  fade: { sides: boolean; top: boolean; bottom: boolean },
): void {
  const share = (position: number, size: number, start: boolean, end: boolean) =>
    Math.min(1, start ? position / edge : 1, end ? (size - 1 - position) / edge : 1);
  for (let y = 0; y < height; y++) {
    const row = share(y, height, fade.top, fade.bottom);
    for (let x = 0; x < width; x++) {
      const keep = row * share(x, width, fade.sides, fade.sides);
      if (keep < 1) {
        const o = (y * width + x) * 4 + 3;
        out[o] = out[o]! * keep;
      }
    }
  }
}

/** One picture of the clouds: where, at which map zoom, and how much cloud at each point. */
export interface DrawRequest {
  region: Region;
  zoom: number;
  grid: CoverGrid;
}

/** Draws clouds, keeping the last region's shapes: another hour of the same view is quick. */
export function createCloudPainter(): (request: DrawRequest) => Uint8ClampedArray<ArrayBuffer> {
  let last: { key: string; field: CloudField } | undefined;
  return ({ region, zoom, grid }) => {
    const key = JSON.stringify([region, zoom]);
    if (last?.key !== key) last = { key, field: cloudField(region, zoom) };
    const { width, height } = region;
    const out = new Uint8ClampedArray(width * height * 4);
    // Fainter over a city, where the streets underneath matter.
    paintClouds(last.field, spreadCover(region, grid), out, zoom > CITY_ZOOM ? 0.65 : 1);
    fadeEdges(out, width, height, FADE * Math.min(width, height), {
      sides: !isWorld(region),
      top: region.y > 0,
      bottom: region.y + height * region.step < 1 - region.step,
    });
    return out;
  };
}
