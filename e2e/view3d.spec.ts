import type { Page } from '@playwright/test';
import { moonPosition } from '../src/core/astro/moon';
import { buildingTileset, expect, mapRegion, openDrawer, openPill, test } from './support';

// The browser tests build the 3D view from local fixtures (playwright.config.ts: VITE_SCENE3D):
// the bare ellipsoid as ground, and the test building of support.ts. The Moon is the app's own.
const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
/** A night before the full Moon: the Moon stands high in the south-east. */
const AT = '2026-12-23T22:00:00Z';
const LINK = `/?lat=${PARIS.latitude}&lon=${PARIS.longitude}&elev=35&place=Paris&t=${AT}&refr=1`;
const moon = moonPosition(PARIS, new Date(AT), { refraction: true });

// Cesium draws in software here (no GPU): opening the view takes seconds, more with four at once.
test.describe.configure({ timeout: 90_000 });

type Rgb = [number, number, number];

/** The drawn Moon: bright, and warmer than the white test building and the night sky. */
function isMoon([r, , b]: Rgb): boolean {
  return r >= 150 && r - b >= 12;
}

/** A daytime sky: blue. */
function isSky([r, , b]: Rgb): boolean {
  return b >= 150 && b - r >= 20;
}

/** The plain ground of the tests (#626a5c, lit): a dull green-grey. */
function isGround([r, g, b]: Rgb): boolean {
  return g < 170 && g >= r && g >= b && g - b < 40;
}

/** The colour the 3D view drew `dy` CSS pixels below its centre (above when negative). */
function pixel(page: Page, dy = 0): Promise<Rgb> {
  // As a string: the tests are compiled without the DOM's types. The 3D view keeps its drawing
  // in tests (preserveDrawingBuffer), so a copy shows the last frame.
  return page.evaluate(`(() => {
    const canvas = document.querySelector('[data-testid="view3d"] .cesium-widget canvas');
    if (!canvas) return [0, 0, 0];
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d');
    context.drawImage(canvas, 0, 0);
    const scale = canvas.width / canvas.clientWidth;
    const y = Math.round(canvas.height / 2 + ${dy} * scale);
    return Array.from(context.getImageData(Math.round(canvas.width / 2), y, 1, 1).data.slice(0, 3));
  })()`);
}

/** Waits until the 3D view has loaded what it shows: the loading text gives way. */
async function loaded(page: Page): Promise<void> {
  await expect(page.getByTestId('view3d-status')).toHaveText('', { timeout: 45_000 });
}

const show3d = (page: Page) => page.getByRole('button', { name: 'Show the 3D view' });
const showMap = (page: Page) => page.getByRole('button', { name: 'Show the map' });

test('opens facing the Moon, and goes back to the map', async ({ page }) => {
  expect(moon.altitudeDeg).toBeGreaterThan(20);
  await page.goto(LINK);
  await show3d(page).click();
  await expect(page).toHaveURL(/view=3d/);
  await loaded(page);
  await expect
    .poll(() => pixel(page).then(isMoon), { message: 'the Moon in the middle' })
    .toBe(true);

  await showMap(page).click();
  await expect(mapRegion(page)).toBeVisible();
  await expect(page).not.toHaveURL(/view=/);
  await expect(page.locator('.cesium-widget')).toHaveCount(0);
});

test('a building toward the Moon hides it', async ({ page, buildings }) => {
  // Its roof edge is exactly at the Moon's altitude: the upper half of the Moon shows above it,
  // the lower half is behind it. Without a real depth test the Moon is drawn over the building.
  const distanceM = 60;
  buildings.set(
    buildingTileset(PARIS, {
      azimuthDeg: moon.azimuthDeg,
      distanceM,
      widthM: 80,
      heightM: 1.7 + distanceM * Math.tan((moon.altitudeDeg * Math.PI) / 180),
    }),
  );
  await page.goto(`${LINK}&view=3d`);
  await loaded(page);
  await expect
    .poll(() => pixel(page, -3).then(isMoon), { message: 'the Moon above the roof' })
    .toBe(true);
  const below = await pixel(page, 3);
  expect(isMoon(below), `below the roof: rgb(${below.join(', ')})`).toBe(false);
});

test('moves with the place and the time, in the same drawing', async ({ page }) => {
  await page.goto(`${LINK}&view=3d`);
  await loaded(page);
  await expect.poll(() => pixel(page).then(isMoon)).toBe(true);
  await page.evaluate(`document.querySelector('.cesium-widget canvas').dataset.first = 'yes'`);

  // Two hours later the Moon has moved on; the view still looks where it looked.
  const time = await openPill(page, 'Time');
  await time.getByLabel('Date', { exact: true }).fill('2026-12-24');
  await time.locator('input[name="time"]').fill('01:00');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/t=2026-12-24T00%3A00/);
  await expect.poll(() => pixel(page).then(isMoon)).toBe(false);

  // A new place turns the view to the Moon again.
  const place = await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
  await place.getByRole('textbox', { name: 'Latitude' }).fill('45.764');
  await place.getByRole('textbox', { name: 'Longitude' }).fill('4.8357');
  await place.getByRole('button', { name: 'Apply' }).click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/lat=45\.764/);
  await expect.poll(() => pixel(page).then(isMoon)).toBe(true);

  await expect(page.locator('.cesium-widget canvas[data-first="yes"]')).toHaveCount(1);
});

test('leaves no 3D drawing behind after going back and forth', async ({ page }) => {
  const contextWarnings: string[] = [];
  page.on('console', (message) => {
    if (/WebGL context/i.test(message.text())) contextWarnings.push(message.text());
  });
  await page.goto(LINK);
  for (let round = 0; round < 5; round += 1) {
    await show3d(page).click();
    // Half the time it goes back before the view has loaded.
    if (round % 2 === 0) await loaded(page);
    else await expect(page.getByTestId('view3d')).toBeVisible();
    await showMap(page).click();
    await expect(mapRegion(page)).toBeVisible();
    await expect(page.locator('.cesium-widget')).toHaveCount(0);
  }
  await show3d(page).click();
  await loaded(page);
  await expect(page.locator('.cesium-widget canvas')).toHaveCount(1);
  expect(contextWarnings).toEqual([]);
});

test('near the North Pole, with the Moon down, it looks level toward it', async ({ page }) => {
  const pole = { latitude: 89, longitude: 0, elevationM: 0 };
  const at = '2026-06-26T00:00:00Z'; // the midnight sun
  expect(moonPosition(pole, new Date(at), { refraction: true }).altitudeDeg).toBeLessThan(-10);
  await page.goto(`/?lat=89&lon=0&elev=0&place=Pole&t=${at}&refr=1&view=3d`);
  // Sky above the middle, ground below: drawn, level, no NaN in the camera. (A level view loads
  // hundreds of ground tiles, too slow in software to wait for all of them.)
  await expect
    .poll(async () => [isSky(await pixel(page, -100)), isGround(await pixel(page, 100))], {
      timeout: 45_000,
    })
    .toEqual([true, true]);
});

test('without WebGL, says so and shows the map', async ({ page }) => {
  // Refuse WebGL to the 3D view only: the map keeps it.
  await page.addInitScript(`{
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).startsWith('webgl') && this.closest('[data-testid="view3d"]')) return null;
      return getContext.call(this, type, ...rest);
    };
  }`);
  await page.goto(`${LINK}&view=3d`);
  await expect(
    page.getByRole('status').filter({ hasText: "The 3D view can't load right now." }),
  ).toBeVisible();
  await expect(mapRegion(page)).toBeVisible();
  await expect(page).not.toHaveURL(/view=/);
  await expect(show3d(page)).toBeVisible();
});

test('leaves the browser its own shortcuts', async ({ page }) => {
  await page.goto(`${LINK}&view=3d`);
  await expect(page.getByTestId('view3d')).toBeVisible();
  // Whether the view keeps a key for itself (then the browser does nothing with it).
  const takes = (key: string, modifier = '') =>
    page.evaluate(`(() => {
      const init = { key: '${key}', bubbles: true, cancelable: true };
      if ('${modifier}') init['${modifier}'] = true;
      const event = new KeyboardEvent('keydown', init);
      document.querySelector('[data-testid="view3d"]').dispatchEvent(event);
      return event.defaultPrevented;
    })()`);
  expect(await takes('ArrowLeft')).toBe(true);
  expect(await takes('+')).toBe(true);
  expect(await takes('+', 'ctrlKey'), 'Ctrl + zooms the page').toBe(false);
  expect(await takes('-', 'metaKey'), 'Cmd − zooms the page').toBe(false);
  expect(await takes('ArrowLeft', 'altKey'), 'Alt ← goes back').toBe(false);
});
