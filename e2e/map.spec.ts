import type { Page } from '@playwright/test';
import {
  boxOf,
  centreOf,
  ELEVATION_M,
  ELEVATION_URL,
  expect,
  MAP_STYLE_URL,
  mapRegion,
  markerOffsetFromCentre,
  openMoonInfo,
  openPill,
  PARIS,
  placeName,
  test,
} from './support';

/** Paris, 23 Dec 2026 21:00 CET: Moon up in the east; it set at 08:26 and rose at 15:56 that day. */
const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/** Counts elevation lookups from now on. */
function countElevationLookups(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.url().startsWith(ELEVATION_URL)) count += 1;
  });
  return () => count;
}

test('shows the observer, the Moon with its phase and where it sets and rises next', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByRole('img', { name: /^Moon: Moon \d+\.\d° E, .+ lit$/ })).toBeVisible();
  await expect(map.getByText('Moonset Thu 09:29', { exact: true })).toBeVisible();
  await expect(map.getByText('Moonrise Thu 17:14', { exact: true })).toBeVisible();
  // The key sits in the Moon card, beside the map.
  const legend = page.getByRole('list', { name: 'Map legend' });
  await expect(legend).toContainText('Moonset Thu 09:29, 313.1° NW');
  await expect(legend).toContainText('Moonrise Thu 17:14, 48.1° NE');
  await expect(legend).toContainText(/Moon now, \d+\.\d° E, above the horizon/);
  // Nothing that is already over.
  await expect(legend).not.toContainText('08:26');
  await expect(legend).not.toContainText('15:56');
});

test('a rise later the same day needs no weekday', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-12-23T11:00:00Z`);
  const legend = page.getByRole('list', { name: 'Map legend' });
  await expect(legend).toContainText('Moonrise 15:56, 45.5° NE');
  await expect(legend).toContainText('Moonset Thu 09:29');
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
  await expect(placeName(page)).toHaveText(/^48\.8\d{3}° N, 2\.3\d{3}° E$/);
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
  // Upper right of the free map: clear of the card (left) and the verdict (top).
  await canvas.click({ position: { x: box.width / 2 + 220, y: box.height / 2 - 130 } });
  await expect(page).not.toHaveURL(/place=/);
  expect(await markerOffsetFromCentre(page)).toBeGreaterThan(100);

  const panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  await page.keyboard.press('Escape');

  // Pan away by dragging the map, then pick the same place again: it recentres once more.
  const panFrom = await centreOf(canvas);
  await page.mouse.move(panFrom.x + 200, panFrom.y - 120);
  await page.mouse.down();
  await page.mouse.move(panFrom.x + 350, panFrom.y - 20, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);
  await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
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

test('a map that cannot load says so, and the pills and the card still work', async ({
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
  await expect(placeName(page)).toHaveText('Paris');
  await expect(page.getByTestId('moon-glance')).toContainText('In the east');
  const time = await openPill(page, 'Time');
  await time.getByRole('slider', { name: 'Time on the timeline' }).focus();
  await page.keyboard.press('End');
  await expect(page).toHaveURL(/t=2026-12-23T22%3A59%3A00Z/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the rise and set labels stay on the screen, clear of the buttons', async ({ page }) => {
    // Nice: tomorrow's moonrise in the east-north-east, its label close to the right edge.
    await page.goto('/?lat=43.7102&lon=7.262&elev=10&place=Nice&t=2026-12-25T22:30:00Z');
    const moonset = mapRegion(page).getByText('Moonset Sat 10:10', { exact: true });
    const moonrise = mapRegion(page).getByText('Moonrise Sat 20:06', { exact: true });
    const button = page.getByRole('button', { name: 'Zoom out' });
    const inPlace = async () => {
      const [set, rise, zoom] = await Promise.all([moonset, moonrise, button].map(boxOf));
      if (!set || !rise || !zoom) return false;
      return set.x >= 0 && rise.x + rise.width <= zoom.x && set.x + set.width <= rise.x;
    };
    await expect(moonrise).toBeVisible();
    await expect.poll(inPlace).toBe(true);
    // The card pushes the place up, beside the buttons.
    await openMoonInfo(page);
    await expect.poll(inPlace).toBe(true);
  });
});
