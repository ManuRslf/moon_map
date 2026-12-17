import { readFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

const photonParis = readFileSync(
  new URL('../src/providers/geocoding/fixtures/photon-paris.json', import.meta.url),
  'utf8',
);

/** Ground elevation (m) the stubbed Open-Meteo returns. */
export const ELEVATION_M = 36;

/** A shared link to Paris (Horizons fixture site). */
export const PARIS = 'lat=48.8566&lon=2.3522&elev=35&place=Paris';

/** Open-Meteo elevation endpoint (stubbed). */
export const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';

/** OpenFreeMap's style, as the map requests it. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/** A background-only style: the map renders without tiles, glyphs or sprites. */
const stubStyle = JSON.stringify({
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#151a24' } }],
});

/** AWS Terrain Tiles (stubbed: flat ground at TERRAIN_M everywhere). */
export const TERRAIN_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/**';
export const TERRAIN_M = 400;

/** A 256 × 256 Terrarium PNG whose every pixel reads `heightM` ((R·256 + G + B/256) − 32768). */
function flatTerrariumPng(heightM: number): Buffer {
  const value = heightM + 32768;
  const pixel = [Math.floor(value / 256), value % 256, 0];
  const row = Buffer.from([0, ...Array.from({ length: 256 }, () => pixel).flat()]);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(256, 0);
  header.writeUInt32BE(256, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB, no interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: 256 }, () => row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const flatTile = flatTerrariumPng(TERRAIN_M);

interface Terrain {
  /** Every terrain tile URL the page asked for. */
  requests: string[];
  /** From now on, every tile fails (HTTP 503) or, with false, loads again. */
  fail: (failing: boolean) => void;
}

interface Fixtures {
  /** The terrain tiles: flat ground, recorded; tests can make them fail. */
  terrain: Terrain;
  /**
   * Deterministic network: Photon and Open-Meteo answer from fixtures, the map style is a stub
   * and any other OpenFreeMap request fails the test (tests may re-route).
   */
  stubbedApis: undefined;
  /** Every test fails on console errors, except ones containing an allowed fragment. */
  allowConsoleError: (fragment: string) => void;
}

export const test = base.extend<Fixtures>({
  stubbedApis: [
    async ({ page }, use) => {
      await page.route('https://photon.komoot.io/**', (route) =>
        route.fulfill({ contentType: 'application/json', body: photonParis }),
      );
      await page.route(`${ELEVATION_URL}**`, (route) =>
        route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({ elevation: [ELEVATION_M] }),
        }),
      );
      const unexpectedTiles: string[] = [];
      await page.route('https://tiles.openfreemap.org/**', (route) => {
        unexpectedTiles.push(route.request().url());
        return route.fulfill({ status: 404 });
      });
      // Registered last, so it takes precedence for the style URL.
      await page.route(MAP_STYLE_URL, (route) =>
        route.fulfill({ contentType: 'application/json', body: stubStyle }),
      );
      await use(undefined);
      expect(unexpectedTiles, 'unstubbed OpenFreeMap requests').toEqual([]);
    },
    { auto: true },
  ],
  terrain: [
    async ({ page }, use) => {
      const requests: string[] = [];
      let failing = false;
      await page.route(TERRAIN_URL, (route) => {
        requests.push(route.request().url());
        return failing
          ? route.fulfill({ status: 503 })
          : route.fulfill({ contentType: 'image/png', body: flatTile });
      });
      await use({
        requests,
        fail: (on) => {
          failing = on;
        },
      });
    },
    { auto: true },
  ],
  allowConsoleError: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use((fragment) => allowed.push(fragment));
      expect(errors.filter((e) => !allowed.some((fragment) => e.includes(fragment)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The place on the place pill ("Paris"), or the coordinates when unnamed. */
export function placeName(page: Page): Locator {
  return page.getByTestId('place-name');
}

export type PillName = 'Place' | 'Time';

/** The place or time pill at the top left ("Place: Paris", "Time: Wed 23 Dec, 21:00"). */
export function pill(page: Page, name: PillName): Locator {
  return page.getByRole('button', { name: new RegExp(`^${name}:`) });
}

/** The panel a pill opens. */
export function pillPanel(page: Page, name: PillName): Locator {
  return page.getByRole('dialog', { name, exact: true });
}

/** Opens a pill's panel (unless already open) and returns it. */
export async function openPill(page: Page, name: PillName): Promise<Locator> {
  const button = pill(page, name);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  const panel = pillPanel(page, name);
  await expect(panel).toBeVisible();
  return panel;
}

/** The Moon card: the glance, the map key and, after "Show more", the full details. */
export function moonCard(page: Page): Locator {
  return page.getByRole('region', { name: 'Moon', exact: true });
}

/** Grows the Moon card into the full details. */
export async function showMore(page: Page): Promise<void> {
  await moonCard(page).getByRole('button', { name: 'Show more' }).click();
  await expect(moonCard(page).getByRole('button', { name: 'Show less' })).toBeVisible();
}

/**
 * Opens a closed `<details>` by its summary: "Manual location" in the place panel, "About" in the
 * Settings menu, or "More details" in the Moon card's details.
 */
export async function openDrawer(page: Page, name: string): Promise<void> {
  await page.locator('summary', { hasText: name }).click();
}

/** Opens the Settings menu from the gear at the map's top right, and returns it. */
export async function openSettings(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Settings' });
  await expect(menu).toBeVisible();
  return menu;
}

export function mapRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Moon directions map' });
}

export async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return box;
}

/** Centre of an element's box, in page pixels. */
export async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** How far the covers on one side reach into the page (hidden ones have no box). */
async function coverEdge(page: Page, side: 'left' | 'top'): Promise<number> {
  const covers = await page.locator(`[data-map-cover="${side}"]`).all();
  const boxes = await Promise.all(covers.map((cover) => cover.boundingBox()));
  return Math.max(
    0,
    ...boxes.map((b) => (b ? (side === 'left' ? b.x + b.width : b.y + b.height) : 0)),
  );
}

/**
 * Pixel distance between the observer marker and the centre of the map's free part (from tablets
 * up): below the pills, right of the Moon card or the pill panel over it.
 */
export async function markerOffsetFromCentre(page: Page): Promise<number> {
  const map = mapRegion(page);
  const [marker, canvas, left, top] = await Promise.all([
    centreOf(map.getByRole('img', { name: 'Observer' })),
    boxOf(map.locator('canvas')),
    coverEdge(page, 'left'),
    coverEdge(page, 'top'),
  ]);
  const freeLeft = Math.max(canvas.x, left);
  const freeTop = Math.max(canvas.y, top);
  const centre = {
    x: (freeLeft + canvas.x + canvas.width) / 2,
    y: (freeTop + canvas.y + canvas.height) / 2,
  };
  return Math.hypot(marker.x - centre.x, marker.y - centre.y);
}
