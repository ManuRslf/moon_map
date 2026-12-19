import { describe, expect, it } from 'vitest';
import { fromMercator, toMercator } from '../geo/mercator';
import { latticeFor, MAX_POINTS, type MapView } from './lattice';

/** What a `width` × `height` px map shows at `zoom` (MapLibre's world is 512 px at zoom 0). */
function view(latitude: number, longitude: number, zoom: number, width = 1440, height = 900) {
  const { x, y } = toMercator({ latitude, longitude });
  const world = 512 * 2 ** zoom;
  return {
    west: x - width / 2 / world,
    east: x + width / 2 / world,
    north: Math.max(0, y - height / 2 / world),
    south: Math.min(1, y + height / 2 / world),
    zoom,
  } satisfies MapView;
}
const ids = (v: MapView) => latticeFor(v).points.map(({ id }) => id);

describe('latticeFor', () => {
  it('covers the view and a ring around it with at most 80 points, at any zoom', () => {
    for (let zoom = 2; zoom <= 14; zoom += 0.25) {
      const v = view(46.2, 6.15, zoom);
      const { points, columns, rows, x, y, step } = latticeFor(v);
      expect(points).toHaveLength(columns * rows);
      expect(points.length).toBeLessThanOrEqual(MAX_POINTS);
      expect(x).toBeLessThanOrEqual(v.west - step);
      expect(x + (columns - 1) * step).toBeGreaterThanOrEqual(v.east + step);
      // No ring above or below the map itself.
      expect(y).toBeLessThanOrEqual(Math.max(0, v.north - step));
      expect(y + (rows - 1) * step).toBeGreaterThanOrEqual(Math.min(1, v.south + step));
    }
  });

  it('places each point where its row and column say', () => {
    const { points, columns, x, y, step } = latticeFor(view(46.2, 6.15, 8));
    for (const [k, point] of points.entries()) {
      const expected = fromMercator({
        x: x + (k % columns) * step,
        y: y + Math.floor(k / columns) * step,
      });
      expect(point.latitude).toBeCloseTo(expected.latitude, 9);
      expect(point.longitude).toBeCloseTo(expected.longitude, 9);
    }
  });

  it('stays put under a moving map: one cell east changes one column', () => {
    const v = view(46.2, 6.15, 8);
    const { step, rows } = latticeFor(v);
    const before = new Set(ids(v));
    const after = ids({ ...v, west: v.west + step, east: v.east + step });
    expect(after.filter((id) => !before.has(id))).toHaveLength(rows);
  });

  it('keeps the points when zooming in: a coarser lattice is part of a finer one', () => {
    // A small screen, so that neither view is thinned out.
    const at = (zoom: number) => latticeFor(view(46.2, 6.15, zoom, 390, 600));
    const fine = at(8);
    const inside = at(7).points.filter(({ latitude, longitude }) => {
      const { x, y } = toMercator({ latitude, longitude });
      return (
        x >= fine.x &&
        x <= fine.x + (fine.columns - 1) * fine.step &&
        y >= fine.y &&
        y <= fine.y + (fine.rows - 1) * fine.step
      );
    });
    const known = new Set(fine.points.map(({ id }) => id));
    expect(inside.length).toBeGreaterThan(3);
    expect(inside.every(({ id }) => known.has(id))).toBe(true);
  });

  it('crosses the date line with real longitudes, the same points seen from either side', () => {
    const { points } = latticeFor(view(-17, 179.9, 7));
    expect(new Set(points.map(({ id }) => id)).size).toBe(points.length);
    for (const { longitude } of points) {
      expect(longitude).toBeGreaterThanOrEqual(-180);
      expect(longitude).toBeLessThan(180);
    }
    const v = view(-17, 179.9, 7);
    expect(ids({ ...v, west: v.west - 1, east: v.east - 1 })).toEqual(ids(v));
  });

  it('never leaves the map at the poles', () => {
    for (const latitude of [84, -84]) {
      for (const point of latticeFor(view(latitude, 20, 4)).points) {
        expect(Math.abs(point.latitude)).toBeLessThan(85.06);
      }
    }
  });
});
