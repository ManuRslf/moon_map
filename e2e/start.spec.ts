import type { Page } from '@playwright/test';
import {
  expect,
  MAP_STYLE_URL,
  mapRegion,
  moonCard,
  PARIS,
  placePill,
  tape,
  test,
} from './support';

const CHAMONIX = 'lat=45.9237&lon=6.8694&elev=1035&place=Chamonix';
/** A tile server that never answers. */
const SLOW_TILES = 'https://tiles.openfreemap.org/slow/{z}/{x}/{y}.pbf';
const SUMMITS = /alpsPeaks|alps\.worker/;

const styleWithSlowTiles = JSON.stringify({
  version: 8,
  sources: { slow: { type: 'vector', tiles: [SLOW_TILES], maxzoom: 14 } },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#151a24' } },
    { id: 'water', type: 'fill', source: 'slow', 'source-layer': 'water' },
  ],
});

test('the place and the Moon show before the map’s tiles have arrived', async ({ page }) => {
  await page.route(MAP_STYLE_URL, (route) =>
    route.fulfill({ contentType: 'application/json', body: styleWithSlowTiles }),
  );
  await page.route(/\/slow\//, () => Promise.race([]));
  await page.goto(`/?${PARIS}&t=2026-12-23T21:00:00Z`);
  const map = mapRegion(page);
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByRole('img', { name: /^Moon: Moon/ })).toBeVisible();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the map’s code is fetched together with the page', async ({ page }) => {
  await page.goto(`/?${PARIS}`);
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  // In the page as it is sent, not added later by the code itself.
  const html = await (await page.request.get('/')).text();
  const [, mapCode] = /<link rel="modulepreload"[^>]*href="([^"]*MoonMap[^"]*)/.exec(html) ?? [];
  expect(mapCode).toBeDefined();
  // Preloaded, then used: never fetched twice.
  const fetched = await page.evaluate<number>(
    `performance.getEntriesByName(new URL(${JSON.stringify(mapCode)}, location.href).href).length`,
  );
  expect(fetched).toBe(1);
  // Only the map's page needs it.
  const legal = await page.request.get('/legal.html');
  expect(await legal.text()).not.toContain('MoonMap');
});

test('the mountains load after the map and the Moon', async ({ page, terrain }) => {
  let answer: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(MAP_STYLE_URL, async (route) => {
    await held;
    await route.fallback();
  });
  const summits: string[] = [];
  page.on('request', (request) => {
    if (SUMMITS.test(request.url())) summits.push(request.url());
  });
  await page.goto(`/?${CHAMONIX}&t=2026-12-26T12:00:00Z`);
  await expect(page.getByRole('button', { name: /^Place: Chamonix/ })).toBeVisible();
  // Long enough for the page to settle: nothing of the mountains is on its way.
  await page.waitForTimeout(1000);
  expect(summits).toEqual([]);
  expect(terrain.requests).toEqual([]);

  answer?.();
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect.poll(() => terrain.requests.length).toBeGreaterThan(0);
  expect(summits.length).toBeGreaterThan(0);
});

/** Holds the map back until the test lets it go. */
async function holdMap(page: Page) {
  let answer: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(MAP_STYLE_URL, async (route) => {
    await held;
    await route.fallback();
  });
  return () => {
    answer?.();
  };
}
const loading = (page: Page) => page.locator('#loading-page');

test('a small Moon goes through its phases until the map is there, then flies to its place', async ({
  page,
}) => {
  const letGo = await holdMap(page);
  await page.goto(`/?${PARIS}&t=2026-12-23T21:00:00Z`);
  const moon = page.getByRole('img', { name: 'Loading the map' });
  await expect(moon).toBeVisible();
  // Its picture moves from phase to phase, and the rest can already be used.
  const phase = () =>
    page.evaluate<string>(
      `getComputedStyle(document.querySelector('#loading-page img')).transform`,
    );
  const first = await phase();
  await expect.poll(phase).not.toBe(first);
  await expect(placePill(page)).toBeVisible();
  await expect(tape(page, 'Date')).toBeVisible();
  await expect(moonCard(page)).toBeHidden();

  // On every frame from here on, how far the loading Moon is from the one on the map.
  const flight = page.evaluate<number[]>(`new Promise((done) => {
    const middle = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const away = [];
    const start = performance.now();
    const look = () => {
      const from = document.getElementById('loading-page');
      const to = document.querySelector('#map-region [aria-label^="Moon: Moon"]');
      if (!from || performance.now() - start > 8000) return done(away);
      if (to) {
        const [a, b] = [middle(from), middle(to)];
        away.push(Math.hypot(a[0] - b[0], a[1] - b[1]));
      }
      requestAnimationFrame(look);
    };
    look();
  })`);
  letGo();
  const away = await flight;
  await expect(loading(page)).toHaveCount(0);
  await expect(mapRegion(page).getByRole('img', { name: /^Moon: Moon/ })).toBeVisible();
  // They fly together, and meet.
  expect(away.length).toBeGreaterThan(2);
  expect(away.at(-1)).toBeLessThan(12);
});

test('with reduced motion the loading Moon stands still, and is simply gone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const letGo = await holdMap(page);
  await page.goto(`/?${PARIS}&t=2026-12-23T21:00:00Z`);
  await expect(page.getByRole('img', { name: 'Loading the map' })).toBeVisible();
  const running = () =>
    page.evaluate<number>(
      `document.querySelector('#loading-page').getAnimations({ subtree: true }).length`,
    );
  expect(await running()).toBe(0);
  letGo();
  await expect(loading(page)).toHaveCount(0);
  await expect(mapRegion(page).getByRole('img', { name: /^Moon: Moon/ })).toBeVisible();
});
