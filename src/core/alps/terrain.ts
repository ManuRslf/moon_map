import type { GeoPoint } from '../types';

/**
 * Terrain heights from map tiles (Web Mercator, `TILE_SIZE` px square): where a point falls in
 * the tile grid, and the ground height there by bilinear interpolation. Plus the points a sight
 * line from an observer to a summit is checked at.
 */

export const TILE_SIZE = 256;

export interface TileKey {
  z: number;
  x: number;
  y: number;
}

/** "z/x/y", as in the tile URLs. */
export function tileId({ z, x, y }: TileKey): string {
  return `${String(z)}/${String(x)}/${String(y)}`;
}

const DEG = Math.PI / 180;
/** Metres per pixel at the equator at zoom 0 (WGS-84 equatorial circumference / 256). */
const EQUATOR_RESOLUTION_M = 156_543.03392;

/** A point's position in the whole world's pixels at zoom `z`. */
export function worldPixel(point: GeoPoint, z: number): { x: number; y: number } {
  const size = TILE_SIZE * 2 ** z;
  const phi = point.latitude * DEG;
  return {
    x: ((point.longitude + 180) / 360) * size,
    y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * size,
  };
}

/** Metres of ground one pixel spans at `latitude` and zoom `z`. */
export function groundResolutionM(latitude: number, z: number): number {
  return (EQUATOR_RESOLUTION_M * Math.cos(latitude * DEG)) / 2 ** z;
}

/**
 * Tile zoom for terrain `distanceM` from the observer: finest nearby, where a ridge blocks the
 * most sky; coarser far away, where the same height error subtends a smaller angle.
 */
export function zoomForDistance(distanceM: number): number {
  return ZOOM_BANDS.find(([endM]) => distanceM <= endM)?.[1] ?? FAR_ZOOM;
}

const FAR_ZOOM = 8;
/** Each band's outer edge (metres from the observer, included) and its tile zoom. */
const ZOOM_BANDS: readonly (readonly [endM: number, z: number])[] = [
  [10_000, 12],
  [30_000, 11],
  [80_000, 10],
  [150_000, 9],
  [Infinity, FAR_ZOOM],
];

/**
 * The zoom bands from `fromM` outwards: where each starts (`fromM` for the first; a band's end
 * belongs to it), where it ends, and its zoom.
 */
export function zoomBandsFrom(fromM: number): { startM: number; endM: number; z: number }[] {
  const bands: { startM: number; endM: number; z: number }[] = [];
  let startM = 0;
  for (const [endM, z] of ZOOM_BANDS) {
    if (fromM <= endM) bands.push({ startM: Math.max(startM, fromM), endM, z });
    startM = endM;
  }
  return bands;
}

/**
 * The ground a sight line ignores: within one pixel of the eye at the nearest zoom (its own
 * ground), and two pixels of the summit at the summit's zoom (its shoulders).
 */
export function sightGuards(
  observer: GeoPoint,
  target: GeoPoint,
  distanceM: number,
): { guardStartM: number; guardEndM: number } {
  return {
    guardStartM: groundResolutionM(observer.latitude, zoomForDistance(0)),
    guardEndM: 2 * groundResolutionM(target.latitude, zoomForDistance(distanceM)),
  };
}

/** A point on a sight line, its distance from the observer, and the tile zoom to read it at. */
export interface SightSample {
  point: GeoPoint;
  distanceM: number;
  z: number;
}

type Vector = readonly [number, number, number];

function unitVector({ latitude, longitude }: GeoPoint): Vector {
  const [phi, lambda] = [latitude * DEG, longitude * DEG];
  return [Math.cos(phi) * Math.cos(lambda), Math.cos(phi) * Math.sin(lambda), Math.sin(phi)];
}

/**
 * The point a fraction `f` of the way along the great circle from `from` to `to`, or undefined
 * when the two coincide. Spherical interpolation, not GeographicLib per point: a place checks
 * millions of these, and the sphere is metres off.
 */
function greatCircle(from: GeoPoint, to: GeoPoint): ((f: number) => GeoPoint) | undefined {
  const a = unitVector(from);
  const b = unitVector(to);
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  if (omega === 0) return undefined;
  const sinOmega = Math.sin(omega);
  return (f) => {
    const wa = Math.sin((1 - f) * omega) / sinOmega;
    const wb = Math.sin(f * omega) / sinOmega;
    const [x, y, zc] = [wa * a[0] + wb * b[0], wa * a[1] + wb * b[1], wa * a[2] + wb * b[2]];
    return { latitude: Math.atan2(zc, Math.hypot(x, y)) / DEG, longitude: Math.atan2(y, x) / DEG };
  };
}

/**
 * Points along the great circle from `from` to `to` (`distanceM` apart along the ground), one
 * pixel apart at each point's zoom, strictly between the two ends, lazily: a sight line can stop
 * early.
 */
export function* sightSteps(
  from: GeoPoint,
  to: GeoPoint,
  distanceM: number,
): Generator<SightSample, void, undefined> {
  const at = greatCircle(from, to);
  if (!(distanceM > 0) || !at) return;
  let latitude = from.latitude;
  for (
    let s = groundResolutionM(latitude, zoomForDistance(0));
    s < distanceM;
    s += groundResolutionM(latitude, zoomForDistance(s))
  ) {
    const point = at(s / distanceM);
    latitude = point.latitude;
    yield { point, distanceM: s, z: zoomForDistance(s) };
  }
}

/**
 * Points a quarter tile (at zoom `z`) apart along the same line as `sightSteps`, from `startM` to
 * `endM`, both included: enough to list ahead nearly every tile the samples between will read.
 */
export function coarseSteps(
  from: GeoPoint,
  to: GeoPoint,
  distanceM: number,
  startM: number,
  endM: number,
  z: number,
): SightSample[] {
  const at = greatCircle(from, to);
  if (!(distanceM > 0) || !at || endM < startM) return [];
  const steps: SightSample[] = [];
  for (let s = startM; ;) {
    const point = at(s / distanceM);
    steps.push({ point, distanceM: s, z });
    if (s >= endM) return steps;
    s = Math.min(endM, s + (groundResolutionM(point.latitude, z) * TILE_SIZE) / 4);
  }
}

/** All of `sightSteps`, as an array. */
export function sightSamples(from: GeoPoint, to: GeoPoint, distanceM: number): SightSample[] {
  return [...sightSteps(from, to, distanceM)];
}

/** The pixels (world pixel coordinates) a bilinear read at `point` uses, and its weights. */
function footprint(point: GeoPoint, z: number) {
  const { x, y } = worldPixel(point, z);
  // Pixel (i, j) holds the height at its centre, (i + ½, j + ½).
  const [u, v] = [x - 0.5, y - 0.5];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  return { i, j, fx: u - i, fy: v - j };
}

/** The tiles every sample reads from, each once. */
export function tilesFor(samples: Iterable<SightSample>): TileKey[] {
  const tiles = new Map<string, TileKey>();
  for (const { point, z } of samples) {
    const { i, j } = footprint(point, z);
    for (const px of [i, i + 1]) {
      for (const py of [j, j + 1]) {
        const key = { z, x: Math.floor(px / TILE_SIZE), y: Math.floor(py / TILE_SIZE) };
        tiles.set(tileId(key), key);
      }
    }
  }
  return [...tiles.values()];
}

/** Pixels around a segment that its bilinear reads may reach (they read up to 1.5 px off). */
const READ_MARGIN_PX = 2;

/**
 * Every tile a read anywhere between consecutive `steps` (at one zoom, along one line) may need:
 * the tiles under each segment's box in the tile grid, widened by the bilinear reads' reach.
 * With steps a quarter tile apart (`coarseSteps`) the line is straight in the grid to well under
 * a pixel, so no tile a sample reads is left out, even where the line clips a tile's corner.
 */
export function tilesAlong(steps: readonly SightSample[]): TileKey[] {
  const tiles = new Map<string, TileKey>();
  let previous: { x: number; y: number; z: number } | undefined;
  for (const { point, z } of steps) {
    const here = { ...worldPixel(point, z), z };
    const from = previous?.z === z ? previous : here;
    const tile = (px: number) => Math.floor(px / TILE_SIZE);
    const [x0, x1] = [Math.min(from.x, here.x), Math.max(from.x, here.x)];
    const [y0, y1] = [Math.min(from.y, here.y), Math.max(from.y, here.y)];
    for (let x = tile(x0 - READ_MARGIN_PX); x <= tile(x1 + READ_MARGIN_PX); x += 1) {
      for (let y = tile(y0 - READ_MARGIN_PX); y <= tile(y1 + READ_MARGIN_PX); y += 1) {
        tiles.set(tileId({ z, x, y }), { z, x, y });
      }
    }
    previous = here;
  }
  return [...tiles.values()];
}

/** A height was read from a tile that isn't loaded. */
export class MissingTileError extends RangeError {
  override readonly name = 'MissingTileError';
  readonly key: TileKey;

  constructor(key: TileKey) {
    super(`Missing terrain tile ${tileId(key)}`);
    this.key = key;
  }
}

/** Ground height (metres) at a point, read at tile zoom `z`. */
export type HeightAt = (point: GeoPoint, z: number) => number;

/**
 * Heights from decoded tiles (row-major `TILE_SIZE²` arrays, keyed by `tileId`), interpolated
 * bilinearly across tile edges. Reading outside the given tiles throws a `MissingTileError`.
 */
export function heightsFromTiles(tiles: ReadonlyMap<string, Float32Array>): HeightAt {
  // Consecutive reads mostly fall in the same tile: keep it at hand.
  let last: (TileKey & { heights: Float32Array }) | undefined;
  const pixel = (z: number, px: number, py: number): number => {
    const [x, y] = [Math.floor(px / TILE_SIZE), Math.floor(py / TILE_SIZE)];
    if (last?.z !== z || last.x !== x || last.y !== y) {
      const heights = tiles.get(tileId({ z, x, y }));
      if (!heights) throw new MissingTileError({ z, x, y });
      last = { z, x, y, heights };
    }
    const value = last.heights[(py - y * TILE_SIZE) * TILE_SIZE + (px - x * TILE_SIZE)];
    if (value === undefined) throw new RangeError(`Short terrain tile ${tileId(last)}`);
    return value;
  };
  return (point, z) => {
    const { i, j, fx, fy } = footprint(point, z);
    const top = pixel(z, i, j) * (1 - fx) + pixel(z, i + 1, j) * fx;
    const bottom = pixel(z, i, j + 1) * (1 - fx) + pixel(z, i + 1, j + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}
