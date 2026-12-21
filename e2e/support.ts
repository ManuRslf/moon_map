import { readFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

const placesParis = readFileSync(
  new URL('../src/providers/geocoding/fixtures/open-meteo-paris.json', import.meta.url),
  'utf8',
);

/** Ground elevation (m) the stubbed Open-Meteo returns. */
export const ELEVATION_M = 36;

/** A shared link to Paris (Horizons fixture site). */
export const PARIS = 'lat=48.8566&lon=2.3522&elev=35&place=Paris';

/** Open-Meteo elevation endpoint (stubbed). */
export const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';
export const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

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

/** The box every 3D test building is made of (scripts/make-test-box.mjs). */
const testBox = readFileSync(new URL('./fixtures/box.glb', import.meta.url));

/** Any request to Cesium ion: the browser tests build the 3D view from local fixtures only. */
const CESIUM_HOSTS = /^https:\/\/([^/]+\.)?cesium\.com\//;

/** A test building in front of the observer, on the ellipsoid (the 3D view's ground in tests). */
export interface Building {
  /** Direction from the observer to the middle of its near face, degrees from true north. */
  azimuthDeg: number;
  /** Distance to its near face, which is square to that direction. */
  distanceM: number;
  /** Width, and depth, in metres. */
  widthM: number;
  heightM: number;
}

type Vec3 = [number, number, number];

/** WGS 84 position (`heightM` above the ellipsoid) and its east, north and up directions, ECEF. */
function enuAt(latitude: number, longitude: number, heightM: number): [Vec3, Vec3, Vec3, Vec3] {
  const a = 6378137;
  const e2 = (1 / 298.257223563) * (2 - 1 / 298.257223563);
  const phi = (latitude * Math.PI) / 180;
  const lambda = (longitude * Math.PI) / 180;
  const n = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const [sp, cp, sl, cl] = [Math.sin(phi), Math.cos(phi), Math.sin(lambda), Math.cos(lambda)];
  return [
    [(n + heightM) * cp * cl, (n + heightM) * cp * sl, (n * (1 - e2) + heightM) * sp],
    [-sl, cl, 0],
    [-sp * cl, -sp * sl, cp],
    [cp * cl, cp * sl, sp],
  ];
}

const plus = (p: Vec3, q: Vec3, k = 1): Vec3 => [p[0] + k * q[0], p[1] + k * q[1], p[2] + k * q[2]];
const times = (p: Vec3, k: number): Vec3 => [k * p[0], k * p[1], k * p[2]];

/**
 * The 3D Tiles tileset the 3D view loads in tests (/e2e-building/tileset.json): the test box,
 * scaled and turned to stand as `building` says. Without a building, an empty tileset.
 * glTF is y-up; 3D Tiles turn it z-up, so the box's x is "right", its −z (as y) "away", y "up".
 */
export function buildingTileset(
  observer: { latitude: number; longitude: number },
  building?: Building,
): object {
  if (!building) {
    return {
      asset: { version: '1.1' },
      geometricError: 0,
      root: { boundingVolume: { sphere: [0, 0, 0, 1] }, geometricError: 0 },
    };
  }
  const { azimuthDeg, distanceM, widthM, heightM } = building;
  const [origin, east, north, up] = enuAt(observer.latitude, observer.longitude, 0);
  const az = (azimuthDeg * Math.PI) / 180;
  const away = plus(times(east, Math.sin(az)), north, Math.cos(az));
  const right = plus(times(east, Math.cos(az)), north, -Math.sin(az));
  const centre = plus(origin, away, distanceM + widthM / 2);
  return {
    asset: { version: '1.1' },
    geometricError: 1000,
    root: {
      transform: [
        ...times(right, widthM),
        0,
        ...times(away, widthM),
        0,
        ...times(up, heightM),
        0,
        ...centre,
        1,
      ],
      boundingVolume: { box: [0, 0, 0.5, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5] },
      geometricError: 0,
      refine: 'REPLACE',
      content: { uri: 'box.glb' },
    },
  };
}

interface Buildings {
  /** From the next opening of the 3D view on, its tileset is this one (see buildingTileset). */
  set: (tileset: object) => void;
}

interface Terrain {
  /** Every terrain tile URL the page asked for. */
  requests: string[];
  /** From now on, every tile fails (HTTP 503) or, with false, loads again. */
  fail: (failing: boolean) => void;
}

/** Open-Meteo's hosts for weather (stubbed). */
const WEATHER_URLS =
  /^https:\/\/(ensemble-api\.open-meteo\.com\/|api\.open-meteo\.com\/(v1\/forecast|data\/))/;
/** The stubbed forecast: hourly from here, 16 days, the last 21 hours without data. */
const FORECAST_START = Date.parse('2026-12-20T00:00:00Z') / 1000;
const FORECAST_HOURS = 384;
const FORECAST_DATA = 363;
const RUNS = 51;

/** Cloud cover (percent) of one run at one time. */
type Cover = (time: Date, run: number) => number;
/** A sky that is clear in `clear` of the 51 runs. */
export const clearIn =
  (clear: number): Cover =>
  (_, run) =>
    run < clear ? 10 : 90;

interface Weather {
  /** Every weather URL the page asked for. */
  requests: string[];
  /** From the next request on. All 51 runs clear by default. */
  cover: (cover: Cover) => void;
  /** From now on, every weather request gets this status (0: answers again). */
  status: (status: number) => void;
}

function weatherAnswer(url: URL, cover: Cover): unknown {
  if (url.pathname.startsWith('/data/')) {
    return { last_run_initialisation_time: FORECAST_START + 6 * 3600 };
  }
  const time = Array.from({ length: FORECAST_HOURS }, (_, k) => FORECAST_START + k * 3600);
  const series = (value: (time: Date) => number) =>
    time.map((t, k) => (k < FORECAST_DATA ? value(new Date(t * 1000)) : null));
  if (url.pathname === '/v1/forecast') {
    return {
      hourly: {
        time,
        cloud_cover_low: series(() => 12),
        cloud_cover_mid: series(() => 34),
        cloud_cover_high: series(() => 56),
        precipitation: series(() => 0.4),
        visibility: series(() => 24_000),
      },
    };
  }
  if (url.searchParams.get('models') === 'ecmwf_ifs025') {
    const runs = Array.from({ length: RUNS }, (_, run): [string, (number | null)[]] => [
      run === 0 ? 'cloud_cover' : `cloud_cover_member${String(run).padStart(2, '0')}`,
      series((t) => cover(t, run)),
    ]);
    return { hourly: { time, ...Object.fromEntries(runs) } };
  }
  const mean = (t: Date) =>
    Array.from({ length: RUNS }, (_, run) => cover(t, run)).reduce((a, b) => a + b) / RUNS;
  const point = { hourly: { time, cloud_cover: series(mean) } };
  const points = (url.searchParams.get('latitude') ?? '').split(',').length;
  return points === 1 ? point : Array.from({ length: points }, () => point);
}

interface Fixtures {
  /** The weather: clear by default, recorded; tests can change the clouds or make it fail. */
  weather: Weather;
  /** The terrain tiles: flat ground, recorded; tests can make them fail. */
  terrain: Terrain;
  /**
   * Deterministic network: Open-Meteo (places, heights, weather) answers from fixtures, the map style is a stub
   * and any other OpenFreeMap request fails the test (tests may re-route).
   */
  stubbedApis: undefined;
  /** Every test fails on console errors, except ones containing an allowed fragment. */
  allowConsoleError: (fragment: string) => void;
  /** The 3D view's buildings: none by default; Cesium ion is never asked. */
  buildings: Buildings;
}

export const test = base.extend<Fixtures>({
  stubbedApis: [
    async ({ page }, use) => {
      await page.route(`${GEOCODING_URL}**`, (route) =>
        route.fulfill({ contentType: 'application/json', body: placesParis }),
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
      const unexpectedWeather: string[] = [];
      page.on('request', (request) => {
        const url = request.url();
        const stubbed =
          WEATHER_URLS.test(url) || url.startsWith(ELEVATION_URL) || url.startsWith(GEOCODING_URL);
        if (url.includes('open-meteo.com/') && !stubbed) unexpectedWeather.push(url);
      });
      await use(undefined);
      expect(unexpectedTiles, 'unstubbed OpenFreeMap requests').toEqual([]);
      expect(unexpectedWeather, 'unstubbed Open-Meteo requests').toEqual([]);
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
  weather: [
    async ({ page }, use) => {
      const requests: string[] = [];
      let cover: Cover = clearIn(RUNS);
      let status = 0;
      await page.route(WEATHER_URLS, (route) => {
        const url = route.request().url();
        requests.push(url);
        return status
          ? route.fulfill({ status })
          : route.fulfill({
              contentType: 'application/json',
              body: JSON.stringify(weatherAnswer(new URL(url), cover)),
            });
      });
      await use({
        requests,
        cover: (next) => {
          cover = next;
        },
        status: (next) => {
          status = next;
        },
      });
    },
    { auto: true },
  ],
  buildings: [
    async ({ page }, use) => {
      let tileset = buildingTileset({ latitude: 0, longitude: 0 });
      await page.route('**/e2e-building/tileset.json', (route) =>
        route.fulfill({ contentType: 'application/json', body: JSON.stringify(tileset) }),
      );
      await page.route('**/e2e-building/box.glb', (route) =>
        route.fulfill({ contentType: 'model/gltf-binary', body: testBox }),
      );
      const ion: string[] = [];
      await page.route(CESIUM_HOSTS, (route) => {
        ion.push(route.request().url());
        return route.abort();
      });
      await use({
        set: (next) => {
          tileset = next;
        },
      });
      expect(ion, 'requests to Cesium ion').toEqual([]);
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
      // Anything the security policy blocks, also what the code catches and the console never shows.
      await page.addInitScript(
        `document.addEventListener('securitypolicyviolation', (e) => {
          console.error('Blocked by the security policy: ' + e.violatedDirective + ' ' + e.blockedURI);
        });`,
      );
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

/** The button at the bottom right that shows the Moon card on a phone. */
export function moreInfo(page: Page): Locator {
  return page.getByRole('button', { name: 'More info' });
}

/** On a phone the Moon card waits behind "More info": shows it and returns it. */
export async function openMoonInfo(page: Page): Promise<Locator> {
  await moreInfo(page).click();
  await expect(moonCard(page)).toBeVisible();
  return moonCard(page);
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

/**
 * A phone orientation event as Chrome sends it (absolute, alpha counter-clockwise from magnetic
 * north). Default: held upright, so its back points at 360 − alpha.
 */
export async function sendOrientation(page: Page, alpha: number, beta = 90, gamma = 0) {
  const init = JSON.stringify({ alpha, beta, gamma, absolute: true });
  await page.evaluate(
    `window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', ${init}))`,
  );
}
