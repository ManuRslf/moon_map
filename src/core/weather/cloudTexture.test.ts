import { describe, expect, it } from 'vitest';
import {
  type CloudField,
  cloudField,
  createCloudPainter,
  fadeEdges,
  paintClouds,
  spreadCover,
} from './cloudTexture';

const ZOOM = 7;
/** World units of one field pixel: two screen pixels, as on the map. */
const STEP = 2 / (512 * 2 ** ZOOM);
const region = (x: number, y: number, width = 300, height = 200) => ({
  x,
  y,
  step: STEP,
  width,
  height,
});
/** The least opacity inside a cloud: half of a thin one's, 0.45. */
const INSIDE = 57;
const GENEVA = { x: 0.517, y: 0.356 };

/** A field painted at a uniform cover. */
function painted(field: CloudField, cover: number, opacity = 1): Uint8ClampedArray {
  const out = new Uint8ClampedArray(field.level.length * 4);
  paintClouds(field, new Float32Array(field.level.length).fill(cover), out, opacity);
  return out;
}

const samples = [0, 0.02, 0.05].map((dx) =>
  cloudField(region(GENEVA.x + dx, GENEVA.y, 600, 400), ZOOM),
);

/** Share of the pixels inside a cloud (at least half of its soft edge) at a uniform cover. */
function paintedShare(cover: number): number {
  let inside = 0;
  let total = 0;
  for (const field of samples) {
    const out = painted(field, cover);
    for (let k = 3; k < out.length; k += 4) inside += (out[k] ?? 0) >= INSIDE ? 1 : 0;
    total += field.level.length;
  }
  return (100 * inside) / total;
}

describe('cloudField', () => {
  it('belongs to the world: a place keeps its clouds when the map moves', () => {
    const shift = 40;
    const before = cloudField(region(GENEVA.x, GENEVA.y), ZOOM);
    const after = cloudField(region(GENEVA.x + shift * STEP, GENEVA.y), ZOOM);
    let worst = 0;
    for (let y = 0; y < 200; y++) {
      for (let x = shift; x < 300; x++) {
        const a = before.level[y * 300 + x] ?? 0;
        const b = after.level[y * 300 + x - shift] ?? 0;
        worst = Math.max(worst, Math.abs(a - b));
      }
    }
    expect(worst).toBeLessThan(10);
  });
});

describe('paintClouds', () => {
  it('paints nothing in a clear sky and everything in an overcast one', () => {
    expect(paintedShare(0)).toBe(0);
    expect(paintedShare(100)).toBeGreaterThan(99);
  });

  it.each([10, 30, 50, 70, 90])('covers %i%% of the map when that is the forecast', (cover) => {
    expect(Math.abs(paintedShare(cover) - cover)).toBeLessThan(3);
  });

  /** Mean light of an overcast sky's slopes: those facing the upper left, and those facing away. */
  function slopes(zoom: number): { facing: number; away: number } {
    const step = 2 / (512 * 2 ** zoom);
    const field = cloudField({ ...GENEVA, step, width: 600, height: 400 }, zoom);
    const out = painted(field, 100);
    const sums = { facing: [0, 0], away: [0, 0] };
    for (let y = 20; y < 380; y++) {
      for (let x = 20; x < 580; x++) {
        const level = (dx: number, dy: number) => field.level[(y + dy) * 600 + x + dx] ?? 0;
        // Higher towards the lower right: the slope faces the upper left.
        const rise = (level(6, 8) - level(-6, -8)) / 65_535;
        if (Math.abs(rise) < 0.1) continue;
        const sum = sums[rise > 0 ? 'facing' : 'away'];
        sum[0] = (sum[0] ?? 0) + (out[(y * 600 + x) * 4] ?? 0);
        sum[1] = (sum[1] ?? 0) + 1;
      }
    }
    const mean = ([total = 0, count = 0]: number[]) => total / count;
    return { facing: mean(sums.facing), away: mean(sums.away) };
  }

  it.each([5, 7, 11])('gives clouds volume, lit from the upper left, at zoom %i', (zoom) => {
    const { facing, away } = slopes(zoom);
    expect(facing).toBeGreaterThan(1.5 * away);
  });

  it('stays dim over a dark map, though its shaded sides still show', () => {
    const out = painted(cloudField(region(GENEVA.x, GENEVA.y), ZOOM), 100);
    const light: number[] = [];
    for (let k = 0; k < out.length; k += 4) light.push(((out[k] ?? 0) * (out[k + 3] ?? 0)) / 255);
    light.sort((a, b) => a - b);
    expect(light.reduce((a, b) => a + b, 0) / light.length).toBeLessThan(42);
    expect(light[Math.floor(0.05 * light.length)]).toBeGreaterThan(12);
  });

  it('keeps a sky without forecast empty', () => {
    const field = cloudField(region(GENEVA.x, GENEVA.y), ZOOM);
    const out = new Uint8ClampedArray(field.level.length * 4).fill(9);
    paintClouds(field, new Float32Array(field.level.length).fill(Number.NaN), out, 1);
    expect(out.every((v, k) => k % 4 !== 3 || v === 0)).toBe(true);
  });
});

describe('spreadCover', () => {
  // 5 × 4 points, 100 pixels apart, the first at the region's corner.
  const grid = (cover: (column: number, row: number) => number) => ({
    x: GENEVA.x,
    y: GENEVA.y,
    step: 100 * STEP,
    columns: 5,
    rows: 4,
    cover: Float32Array.from({ length: 20 }, (_, k) => cover(k % 5, Math.floor(k / 5))),
  });
  const at = (cover: Float32Array, x: number, y: number) => cover[y * 300 + x] ?? Number.NaN;

  it('keeps an even sky even, edges included', () => {
    const cover = spreadCover(
      region(GENEVA.x, GENEVA.y),
      grid(() => 70),
    );
    expect(cover.every((v) => Math.abs(v - 70) < 1e-3)).toBe(true);
  });

  it('follows the points: clearer in the west, cloudier in the east, with no step', () => {
    const cover = spreadCover(
      region(GENEVA.x, GENEVA.y),
      grid((column) => column * 25),
    );
    expect(at(cover, 150, 100)).toBeCloseTo(37.5, 1);
    for (let x = 1; x < 300; x++) {
      const step = at(cover, x, 100) - at(cover, x - 1, 100);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThan(0.3);
    }
  });

  it('fills a missing point from the others, and is empty without any', () => {
    const one = spreadCover(
      region(GENEVA.x, GENEVA.y),
      grid((column) => (column === 2 ? Number.NaN : 40)),
    );
    expect(one.every((v) => Math.abs(v - 40) < 1e-3)).toBe(true);
    const none = spreadCover(
      region(GENEVA.x, GENEVA.y),
      grid(() => Number.NaN),
    );
    expect(none.every((v) => Number.isNaN(v))).toBe(true);
  });
});

describe('fadeEdges', () => {
  it('fades to nothing at the edges and leaves the middle alone', () => {
    const out = new Uint8ClampedArray(100 * 60 * 4).fill(200);
    fadeEdges(out, 100, 60, 10, { sides: true, top: true, bottom: true });
    const alpha = (x: number, y: number) => out[(y * 100 + x) * 4 + 3] ?? -1;
    expect(alpha(0, 30)).toBe(0);
    expect(alpha(50, 59)).toBe(0);
    expect(alpha(5, 30)).toBeGreaterThan(50);
    expect(alpha(5, 30)).toBeLessThan(150);
    expect(alpha(50, 30)).toBe(200);
    expect(out[(30 * 100 + 0) * 4]).toBe(200);
  });
});

describe('createCloudPainter', () => {
  const request = (cover: number, x = GENEVA.x, zoom = ZOOM) => ({
    region: region(x, GENEVA.y),
    zoom,
    grid: {
      x,
      y: GENEVA.y,
      step: 100 * STEP,
      columns: 4,
      rows: 3,
      cover: new Float32Array(12).fill(cover),
    },
  });
  const alphas = (image: Uint8ClampedArray) => image.filter((_, k) => k % 4 === 3);
  const thickest = (image: Uint8ClampedArray) => alphas(image).reduce((a, b) => Math.max(a, b), 0);

  it('draws each request as if it were the first, whatever it drew before', () => {
    const paint = createCloudPainter();
    const requests = [
      request(60),
      request(20),
      request(20, 0.6),
      request(20, 0.6, 11),
      request(60),
    ];
    for (const each of requests) {
      const [image, fresh] = [paint(each), createCloudPainter()(each)];
      // Not toEqual: on a difference it would print a quarter of a million numbers.
      expect(image.every((value, k) => value === fresh[k])).toBe(true);
    }
  });

  it('is fainter over a city, where the streets underneath matter', () => {
    const [country, city] = [9, 10].map((zoom) =>
      thickest(createCloudPainter()(request(100, GENEVA.x, zoom))),
    );
    expect(city).toBeLessThan((country ?? 0) * 0.85);
    expect(city).toBeGreaterThan(0);
  });

  it('ends softly: nothing at the edge of the picture', () => {
    const alpha = alphas(createCloudPainter()(request(100)));
    for (let x = 0; x < 300; x++) expect(alpha[x]).toBe(0);
    expect(alpha[100 * 300 + 150]).toBeGreaterThan(0);
  });

  it('has no gap where a picture of the whole world meets itself, nor at the map’s ends', () => {
    const [width, height] = [400, 400];
    const overcast = {
      x: 0,
      y: 0,
      step: 0.25,
      columns: 5,
      rows: 5,
      cover: new Float32Array(25).fill(100),
    };
    const world = { x: 0.2, y: 0, step: 1 / width, width, height };
    const image = createCloudPainter()({ region: world, zoom: 1, grid: overcast });
    const alpha = alphas(image);
    const red = (x: number, y: number) => image[(y * width + x) * 4] ?? 0;
    let seam = 0;
    let usual = 0;
    for (let y = 0; y < height; y++) {
      expect(alpha[y * width]).toBeGreaterThanOrEqual(INSIDE);
      expect(alpha[y * width + width - 1]).toBeGreaterThanOrEqual(INSIDE);
      seam += Math.abs(red(width - 1, y) - red(0, y)) / height;
      usual += Math.abs(red(200, y) - red(201, y)) / height;
    }
    expect(alpha[200]).toBeGreaterThanOrEqual(INSIDE);
    expect(alpha[(height - 1) * width + 200]).toBeGreaterThanOrEqual(INSIDE);
    expect(seam).toBeLessThan(4 * usual + 2);
  });
});
