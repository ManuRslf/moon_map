import type { Page } from '@playwright/test';
import {
  boxOf,
  credits,
  expect,
  mapRegion,
  moreInfo,
  openInfo,
  PARIS,
  tape,
  test,
} from './support';

const GENEVA = '/?lat=46.2096&lon=6.1503&elev=375&t=2026-03-15T04:50:00Z';
const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;
const all = (page: Page) => credits(page).getByRole('button', { name: 'All credits' });

test('the map names its sources; the rest opens and closes', async ({ page }) => {
  await page.goto(EVENING);
  for (const [name, href] of [
    ['OpenFreeMap', 'https://openfreemap.org/'],
    ['© OpenMapTiles', 'https://www.openmaptiles.org/'],
    ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
    ['Open-Meteo', 'https://open-meteo.com/'],
  ] as const) {
    const link = credits(page).getByRole('link', { name, exact: true });
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', href);
  }
  await expect(credits(page).getByText('ECMWF')).toBeHidden();
  await all(page).click();
  await expect(credits(page).getByText('ECMWF')).toBeVisible();
  await expect(all(page)).toHaveAttribute('aria-expanded', 'true');
  await all(page).click();
  await expect(credits(page).getByText('ECMWF')).toBeHidden();
});

test('the credits are as bright as the rest, over the dark behind the date and time', async ({
  page,
}) => {
  await page.goto(EVENING);
  await expect(tape(page, 'Date')).toBeVisible();
  const { x, y, width, height } = await boxOf(credits(page).getByRole('link').first());
  const onTop = await page.evaluate<string>(
    `document.elementsFromPoint(${String(x + width / 2)}, ${String(y + height / 2)})[0].textContent`,
  );
  expect(onTop).toBe('OpenFreeMap');
});

test('no forecast, no forecast credit', async ({ page, weather, allowConsoleError }) => {
  allowConsoleError('503');
  weather.status(503);
  await page.goto(EVENING);
  await expect(credits(page).getByRole('link', { name: '© OpenStreetMap' })).toBeVisible();
  await openInfo(page);
  await expect(page.getByText('Cloud forecast couldn’t load')).toBeVisible();
  await expect(credits(page).getByRole('link', { name: 'Open-Meteo' })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('small near the Alps too, beside More info, and moving the map folds the rest', async ({
    page,
  }) => {
    await page.goto(GENEVA);
    await expect(credits(page).getByRole('link', { name: 'Open-Meteo' })).toBeVisible();
    const line = await boxOf(credits(page));
    const button = await boxOf(moreInfo(page));
    // No higher than the button beside it: they take no map of their own.
    expect(line.y).toBeGreaterThanOrEqual(button.y - 1);
    expect(line.x).toBeGreaterThanOrEqual(0);
    expect(line.x + line.width).toBeLessThanOrEqual(button.x);

    await all(page).tap();
    await expect(credits(page).getByText('Mapzen')).toBeVisible({ timeout: 20_000 });
    await page.mouse.move(150, 300);
    await page.mouse.down();
    await page.mouse.move(150, 360, { steps: 5 });
    await page.mouse.up();
    await expect(credits(page).getByText('Mapzen')).toBeHidden();
  });

  test('a message on the map is never under the credits', async ({
    page,
    terrain,
    allowConsoleError,
  }) => {
    allowConsoleError('Failed to load resource');
    terrain.fail(true);
    await page.goto(GENEVA);
    const notice = mapRegion(page)
      .getByRole('status')
      .filter({ hasText: "Mountain heights couldn't load" });
    await expect(notice).toBeVisible({ timeout: 20_000 });
    const [message, line] = await Promise.all([boxOf(notice), boxOf(credits(page))]);
    expect(message.y + message.height).toBeLessThanOrEqual(line.y);
    expect(message.x + message.width).toBeLessThanOrEqual(390);
  });
});
