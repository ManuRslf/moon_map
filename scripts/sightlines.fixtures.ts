/**
 * Regenerates src/core/alps/fixtures/sightlines.json: real terrain profiles along a few sight
 * lines, from the AWS Terrain Tiles the app uses, so the line-of-sight tests run offline.
 *
 *   pnpm fixtures:sightlines
 *
 * Network access to s3.amazonaws.com is required. Run by hand only; the output is committed.
 * A browser decodes the PNG tiles (Node has no image decoder); the profiles are sampled with the
 * app's own core code, exactly as the app samples them.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { apparentElevationDeg, eyeHeightM } from '../src/core/alps/sight';
import {
  heightsFromTiles,
  sightSamples,
  tileId,
  tilesFor,
  zoomForDistance,
  type TileKey,
} from '../src/core/alps/terrain';
import type { Observer } from '../src/core/types';

// GeographicLib is CommonJS: Node's ESM loader can't take its named export (Vite can, in the
// app), and core/geo/geodesic.ts imports it so; this script calls it directly instead.
const { Geodesic } = createRequire(import.meta.url)('geographiclib-geodesic') as {
  Geodesic: { WGS84: { Inverse: (a: number, b: number, c: number, d: number) => { s12: number } } };
};

const TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const OUT = new URL('../src/core/alps/fixtures/sightlines.json', import.meta.url);

const MONT_BLANC = {
  id: 1,
  name: 'Mont Blanc',
  latitude: 45.8326,
  longitude: 6.8652,
  heightM: 4806,
};
const MATTERHORN = {
  id: 2,
  name: 'Matterhorn',
  latitude: 45.9763,
  longitude: 7.6586,
  heightM: 4478,
};

const CASES: {
  name: string;
  observer: Observer;
  target: typeof MONT_BLANC;
  expected: 'visible' | 'hidden';
}[] = [
  {
    name: 'Mont Blanc from Geneva (Quai du Mont-Blanc)',
    observer: { latitude: 46.2096, longitude: 6.1503, elevationM: 375 },
    target: MONT_BLANC,
    expected: 'visible',
  },
  {
    name: 'Mont Blanc from Lyon (Fourvière)',
    observer: { latitude: 45.7622, longitude: 4.8225, elevationM: 290 },
    target: MONT_BLANC,
    expected: 'visible',
  },
  {
    name: 'Matterhorn from Zermatt',
    observer: { latitude: 46.0207, longitude: 7.7491, elevationM: 1608 },
    target: MATTERHORN,
    expected: 'visible',
  },
  {
    name: 'Mont Blanc from Annecy (lakeside)',
    observer: { latitude: 45.8992, longitude: 6.1294, elevationM: 448 },
    target: MONT_BLANC,
    expected: 'hidden',
  },
];

/** One tile's heights, fetched and decoded in the browser (no colour management). */
async function fetchTile(page: Page, key: TileKey): Promise<Float32Array> {
  const values = await page.evaluate<number[]>(`(async () => {
    const response = await fetch('${TILES}/${tileId(key)}.png');
    if (!response.ok) throw new Error('HTTP ' + response.status + ' for ${tileId(key)}');
    const bitmap = await createImageBitmap(await response.blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
    const context = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const rgba = context.getImageData(0, 0, 256, 256).data;
    const heights = [];
    for (let k = 0; k < rgba.length; k += 4) {
      heights.push(rgba[k] * 256 + rgba[k + 1] + rgba[k + 2] / 256 - 32768);
    }
    return heights;
  })()`);
  return Float32Array.from(values);
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

test('sight-line fixtures', async ({ page }) => {
  await page.goto('about:blank');
  const tiles = new Map<string, Float32Array>();
  const cases = [];
  for (const { name, observer, target, expected } of CASES) {
    const { s12: distanceM } = Geodesic.WGS84.Inverse(
      observer.latitude,
      observer.longitude,
      target.latitude,
      target.longitude,
    );
    const samples = sightSamples(observer, target, distanceM);
    const here = { point: observer, distanceM: 0, z: zoomForDistance(0) };
    for (const key of tilesFor([here, ...samples])) {
      if (!tiles.has(tileId(key))) tiles.set(tileId(key), await fetchTile(page, key));
    }
    const heightAt = heightsFromTiles(tiles);
    // The eye stands on the higher of the given elevation and the terrain data (as the app does).
    const observerGroundM = round(heightAt(observer, here.z), 1);
    const eye = eyeHeightM(observer.elevationM, observerGroundM);
    const placed = {
      distanceM,
      altitudeDeg: apparentElevationDeg(distanceM, target.heightM, eye, true),
    };
    expect(placed.altitudeDeg, `${target.name} above the horizon from ${name}`).toBeGreaterThan(-5);
    const profile = samples.map((s) => [round(s.distanceM, 1), round(heightAt(s.point, s.z), 1)]);
    // The terrain that comes closest to the sight line, for the record.
    let blocking = { distanceM: 0, heightM: 0, angleDeg: -Infinity };
    for (const [distanceM = 0, heightM = 0] of profile) {
      const angleDeg = apparentElevationDeg(distanceM, heightM, eye, true);
      if (angleDeg > blocking.angleDeg) blocking = { distanceM, heightM, angleDeg };
    }
    cases.push({
      name,
      observer,
      observerGroundM,
      target: {
        name: target.name,
        latitude: target.latitude,
        longitude: target.longitude,
        heightM: target.heightM,
      },
      distanceM: round(placed.distanceM, 1),
      expected,
      highestInFront: {
        distanceM: blocking.distanceM,
        heightM: blocking.heightM,
        angleDeg: round(blocking.angleDeg, 4),
      },
      summitAngleDeg: round(placed.altitudeDeg, 4),
      profile,
    });
  }
  const file = {
    source: `${TILES}/{z}/{x}/{y}.png (AWS Terrain Tiles; see Settings › About for credits)`,
    command: 'pnpm fixtures:sightlines',
    fetchedAt: new Date().toISOString(),
    refraction: 'normal (k = 0.13)',
    cases,
  };
  writeFileSync(OUT, `${JSON.stringify(file)}\n`);
});
