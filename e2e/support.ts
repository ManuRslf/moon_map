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

/** The hour's other figures, the same all along the forecast. */
const LAYERS = { low: 12, mid: 34, high: 56, rainMm: 0.4, visibilityM: 24_000, code: 61 };
type Layers = typeof LAYERS;

interface Weather {
  /** Every weather URL the page asked for. */
  requests: string[];
  /** From the next request on. All 51 runs clear by default. */
  cover: (cover: Cover) => void;
  /** From the next request on: cloud layers, rain, visibility, weather code. */
  layers: (layers: Partial<Layers>) => void;
  /** From now on, every weather request gets this status (0: answers again). */
  status: (status: number) => void;
}

function weatherAnswer(url: URL, cover: Cover, layers: Layers): unknown {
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
        cloud_cover_low: series(() => layers.low),
        cloud_cover_mid: series(() => layers.mid),
        cloud_cover_high: series(() => layers.high),
        precipitation: series(() => layers.rainMm),
        visibility: series(() => layers.visibilityM),
        weather_code: series(() => layers.code),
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
}

/** What Safari's engine says of a download that ends because the page is being left. */
const CUT_SHORT = /due to access control checks|Worker failed to load/;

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
      let layers = LAYERS;
      let status = 0;
      await page.route(WEATHER_URLS, (route) => {
        const url = route.request().url();
        requests.push(url);
        return status
          ? route.fulfill({ status })
          : route.fulfill({
              contentType: 'application/json',
              body: JSON.stringify(weatherAnswer(new URL(url), cover, layers)),
            });
      });
      await use({
        requests,
        cover: (next) => {
          cover = next;
        },
        layers: (next) => {
          layers = { ...LAYERS, ...next };
        },
        status: (next) => {
          status = next;
        },
      });
    },
    { auto: true },
  ],
  allowConsoleError: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: string[] = [];
      let leaving = false;
      page.on('request', (request) => {
        if (request.isNavigationRequest()) leaving = true;
      });
      page.on('framenavigated', () => {
        leaving = false;
      });
      const note = (message: string) => {
        if (!(leaving && CUT_SHORT.test(message))) errors.push(message);
      };
      page.on('console', (msg) => {
        if (msg.type() === 'error') note(msg.text());
      });
      page.on('pageerror', (error) => {
        note(error.message);
      });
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

/** The data credits on the map: one line always in view, the rest behind its "i". */
export function credits(page: Page): Locator {
  return mapRegion(page).getByRole('group', { name: 'Map credits' });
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

/** The names of the things on the map that cover each other, or are cut by the screen's edge. */
export async function crowded(page: Page): Promise<string[]> {
  const map = mapRegion(page);
  const things: [string, Locator][] = [
    ['Moonrise', map.getByText(/^Moonrise /)],
    ['Moonset', map.getByText(/^Moonset /)],
    ['Moon', map.getByRole('img', { name: /^Moon: Moon/ })],
    ['place', map.getByRole('img', { name: 'Observer' })],
    ['north', map.getByRole('img', { name: /^North/ })],
    ...['Zoom in', 'Zoom out', 'Use my location', 'Move the Moon', 'Use the compass'].map(
      (name): [string, Locator] => [name, map.getByRole('button', { name })],
    ),
  ];
  const arrow = page.locator('[data-map-arrow]');
  if ((await arrow.count()) > 0) things.push(['arrow', arrow]);
  const card = moonCard(page);
  if (await card.isVisible()) things.push(['card', card]);
  // A label without room waits unseen.
  const seen = (await Promise.all(things.map(([, thing]) => thing.isVisible()))).flatMap(
    (visible, i) => (visible ? [things[i]] : []),
  );
  const boxes = await Promise.all(
    seen.map(async (thing) => {
      // Null for one that has just made way.
      const box = await thing?.[1].boundingBox();
      return thing && box ? { name: thing[0], ...box } : null;
    }),
  );
  const { width = 0 } = page.viewportSize() ?? {};
  const labels = ['Moonrise', 'Moonset', 'Moon', 'arrow'];
  return boxes.flatMap((a, i) => {
    if (!a) return [];
    const cut = labels.includes(a.name) && (a.x < 0 || a.x + a.width > width);
    const over = boxes
      .slice(0, i)
      .filter(
        (b) =>
          b &&
          labels.some((name) => name === a.name || name === b.name) &&
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      );
    return [...(cut ? [`${a.name} is cut`] : []), ...over.map((b) => `${a.name} on ${b?.name}`)];
  });
}

/**
 * A phone orientation event as Chrome sends it (absolute, alpha counter-clockwise from magnetic
 * north), or as Safari does (its own compass heading, clockwise). Default: held upright, so its
 * back points at 360 − alpha.
 */
export async function sendOrientation(page: Page, alpha: number, beta = 90, gamma = 0) {
  const angles = isChromium(page)
    ? { alpha, beta, gamma, absolute: true }
    : {
        alpha: 0,
        beta,
        gamma,
        webkitCompassHeading: (360 - alpha) % 360,
        webkitCompassAccuracy: 10,
      };
  const type = isChromium(page) ? 'deviceorientationabsolute' : 'deviceorientation';
  await page.evaluate(
    `window.dispatchEvent(Object.assign(new Event('${type}'), ${JSON.stringify(angles)}))`,
  );
}

/** Chromium takes real fingers, keys and notches from a test; Safari's engine has no such door. */
export const isChromium = (page: Page): boolean =>
  page.context().browser()?.browserType().name() === 'chromium';

/**
 * A finger drawn along `path` (viewport pixels), one step a frame or so, then lifted. In Safari's
 * engine only the page's own listeners feel it: nothing scrolls and no button is pressed.
 */
export async function drawFinger(
  page: Page,
  path: readonly { x: number; y: number }[],
  { stepMs = 16, restMs = 0 } = {},
): Promise<void> {
  if (!isChromium(page)) {
    await page.evaluate(`(async (path, stepMs, restMs) => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const target = document.elementFromPoint(path[0].x, path[0].y);
      const send = (type, at) => {
        const event = new Event(type, { bubbles: true, cancelable: true });
        const touches = type === 'touchend' ? [] : [{ target, clientX: at.x, clientY: at.y }];
        target.dispatchEvent(Object.assign(event, { touches }));
      };
      for (const [k, at] of path.entries()) {
        send(k === 0 ? 'touchstart' : 'touchmove', at);
        await wait(stepMs);
      }
      await wait(restMs);
      send('touchend', path.at(-1));
    })(${JSON.stringify(path)}, ${String(stepMs)}, ${String(restMs)})`);
    return;
  }
  const client = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number }[],
  ) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  for (const [k, point] of path.entries()) {
    await touch(k === 0 ? 'touchStart' : 'touchMove', [point]);
    await page.waitForTimeout(stepMs);
  }
  if (restMs > 0) await page.waitForTimeout(restMs);
  await touch('touchEnd', []);
  await client.detach();
}

/** A straight way in `steps` steps. */
export function line(
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 8,
): { x: number; y: number }[] {
  return Array.from({ length: steps + 1 }, (_, k) => ({
    x: from.x + ((to.x - from.x) * k) / steps,
    y: from.y + ((to.y - from.y) * k) / steps,
  }));
}
