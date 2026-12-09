import type { Locator, Page } from '@playwright/test';
import { ELEVATION_M, ELEVATION_URL, expect, MAP_STYLE_URL, PARIS, test } from './support';

/** Paris, 23 Dec 2026 21:00 CET: Moon up in the east; Moonset 08:26, Moonrise 15:56. */
const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

function mapRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Moon directions map' });
}

async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return box;
}

/** Centre of an element's box, in page pixels. */
async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Counts elevation lookups from now on. */
function countElevationLookups(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.url().startsWith(ELEVATION_URL)) count += 1;
  });
  return () => count;
}

/** Pixel distance between the observer marker and the centre of the map canvas. */
async function markerOffsetFromCentre(page: Page): Promise<number> {
  const map = mapRegion(page);
  const [marker, canvas] = await Promise.all([
    centreOf(map.getByRole('img', { name: 'Observer' })),
    centreOf(map.locator('canvas')),
  ]);
  return Math.hypot(marker.x - canvas.x, marker.y - canvas.y);
}

test('shows the observer, the Moon with its phase and the day’s rise/set directions', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByRole('img', { name: /^Moon: Moon \d+\.\d° E, .+ lit$/ })).toBeVisible();
  await expect(map.getByText('Moonset 08:26', { exact: true })).toBeVisible();
  await expect(map.getByText('Moonrise 15:56', { exact: true })).toBeVisible();
  const legend = map.getByRole('list', { name: 'Map legend' });
  await expect(legend).toContainText('Moonset 08:26, 314.4° NW');
  await expect(legend).toContainText('Moonrise 15:56, 45.5° NE');
  await expect(legend).toContainText(/Moon now, \d+\.\d° E, above the horizon/);
});

test('clicking the map moves the observer there and looks up its elevation', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  const target = { x: box.width / 2 + 150, y: box.height / 2 - 100 };
  const lookups = countElevationLookups(page);
  await canvas.click({ position: target });

  // North-east of Paris; the place name is gone, so the heading shows the coordinates.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^48\.8\d{3}°, 2\.3\d{3}°$/);
  await expect(page).toHaveURL(/lat=48\.8(?!5660)\d{4}/);
  await expect(page).toHaveURL(/lon=2\.3(?!5220)\d{4}/);
  await expect(page).not.toHaveURL(/place=/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  expect(lookups()).toBe(1);
  // The map stays where the user put it: the marker sits where they clicked.
  const marker = await centreOf(map.getByRole('img', { name: 'Observer' }));
  expect(Math.hypot(marker.x - (box.x + target.x), marker.y - (box.y + target.y))).toBeLessThan(3);
});

test('dragging the observer marker moves the observer on drop', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  const marker = map.getByRole('img', { name: 'Observer' });
  await expect(marker).toBeVisible();
  const from = await centreOf(marker);
  const lookups = countElevationLookups(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y + 40, { steps: 8 });
  await page.mouse.up();
  // South-west of Paris.
  await expect(page).toHaveURL(/lat=48\.8[0-5]\d{3}/);
  await expect(page).toHaveURL(/lon=2\.3[0-4]\d{3}/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  // The drop is not also taken as a map click.
  expect(lookups()).toBe(1);
});

test('a place found by search recentres the map on it', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  await canvas.click({ position: { x: box.width / 2 - 200, y: box.height / 2 + 120 } });
  await expect(page).not.toHaveURL(/place=/);
  expect(await markerOffsetFromCentre(page)).toBeGreaterThan(100);

  await page.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: /^Paris\s+Île-de-France, France$/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Paris, Île-de-France, France');
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);

  // Pan away by dragging the map, then pick the same place again: it recentres once more.
  const panFrom = await centreOf(canvas);
  await page.mouse.move(panFrom.x + 100, panFrom.y + 100);
  await page.mouse.down();
  await page.mouse.move(panFrom.x + 300, panFrom.y + 200, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);
  await page.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: /^Paris\s+Île-de-France, France$/ }).click();
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('a double-click moves the observer once; clicking the observer itself changes nothing', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  const marker = map.getByRole('img', { name: 'Observer' });
  await expect(marker).toBeVisible();
  const lookups = countElevationLookups(page);

  await marker.click();
  await expect(page).toHaveURL(/place=Paris/);
  expect(lookups()).toBe(0);

  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  await canvas.dblclick({ position: { x: box.width / 2 + 120, y: box.height / 2 + 60 } });
  await expect(page).not.toHaveURL(/place=/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  expect(lookups()).toBe(1);
});

test('a map tile that fails to load gives a notice, not the whole-map failure', async ({
  page,
  allowConsoleError,
}) => {
  allowConsoleError('Failed to load resource');
  const tiles = 'https://tiles.example.test';
  await page.route(`${tiles}/**`, (route) => route.fulfill({ status: 500 }));
  await page.route(MAP_STYLE_URL, (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        version: 8,
        sources: { land: { type: 'vector', tiles: [`${tiles}/{z}/{x}/{y}.pbf`], maxzoom: 14 } },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#151a24' } },
          { id: 'land', type: 'fill', source: 'land', 'source-layer': 'land' },
        ],
      }),
    }),
  );
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByText("Part of the map couldn't be loaded.")).toBeVisible();
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByText("The map couldn't be loaded. Everything else works.")).toHaveCount(0);
});

test('a map that cannot load says so, and the results still work', async ({
  page,
  allowConsoleError,
}) => {
  // The browser logs the failed style request itself; the app shows the message instead.
  allowConsoleError('Failed to load resource');
  await page.route(MAP_STYLE_URL, (route) => route.fulfill({ status: 500 }));
  await page.goto(PARIS_EVENING);
  await expect(
    mapRegion(page).getByText("The map couldn't be loaded. Everything else works."),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Paris');
  await expect(page.getByTestId('azimuth')).toContainText('E');
});
