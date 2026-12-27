import type { Page } from '@playwright/test';
import {
  backdrop,
  boxOf,
  closeCard,
  credits,
  expect,
  isChromium,
  mapRegion,
  moonCard,
  openDrawer,
  openInfo,
  openSettings,
  PARIS,
  showMore,
  test,
} from './support';

const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;
const legend = (page: Page) => page.getByRole('list', { name: 'Map legend' });
/** The run covers 1% to 101% of the sky's range: middle 51%, 8 runs in 10 from 11% to 91%. */
const spread = (_: Date, run: number) => Math.min(100, 1 + 2 * run);

test('the details give the clouds and their range, and the rest', async ({ page, weather }) => {
  weather.cover(spread);
  await page.goto(EVENING);
  await showMore(page);
  await expect(legend(page)).toContainText('Clouds 51% (11–91%)');
  const details = moonCard(page).getByRole('region', { name: 'Weather' });
  await expect(details).toContainText('Chance of clear sky29%');
  await expect(details).toContainText('Low, mid, high cloud12%, 34%, 56%');
  await expect(details).toContainText('Rain or snow0.4 mm');
  await expect(details).toContainText('Visibility24 km');
  await expect(details).toContainText('ECMWF');
  // The stubbed run starts at 06:00 UTC; Paris is an hour ahead.
  await expect(details).toContainText('Sun 20 Dec 2026, 07:00');
  await expect(details.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible();

  await closeCard(page);
  const menu = await openSettings(page);
  await menu.getByText('mi, ft').click();
  await closeCard(page);
  await openInfo(page);
  await expect(details).toContainText('Visibility15 mi');
});

for (const [when, time] of [
  ['20 days ahead', '2027-01-12T20:00:00Z'],
  ['in the past', '2026-12-01T20:00:00Z'],
]) {
  test(`${when}: no forecast, and it says so`, async ({ page }) => {
    await page.goto(`/?${PARIS}&t=${time}`);
    await showMore(page);
    await expect(legend(page)).toContainText('Clouds: no forecast available');
    await expect(moonCard(page).getByRole('region', { name: 'Weather' })).toContainText(
      'No forecast available',
    );
  });
}

test('when the weather fails, the rest works', async ({ page, weather, allowConsoleError }) => {
  allowConsoleError('503');
  weather.status(503);
  await page.goto('/?lat=46.2096&lon=6.1503&elev=375&t=2026-03-15T04:50:00Z');
  await showMore(page);
  await expect(legend(page)).toContainText('Clouds: the forecast couldn’t load');
  await expect(legend(page)).toContainText('Moon by Mont Blanc', { timeout: 20_000 });
  await expect(page.getByTestId('moon-glance')).toBeVisible();
});

test('the Clouds switch is remembered; the sources are credited', async ({ page }) => {
  await page.goto(EVENING);
  const clouds = page.getByRole('checkbox', { name: 'Clouds' });
  await openSettings(page);
  await expect(clouds).toBeChecked();
  await clouds.uncheck();
  await openDrawer(page, 'About');
  await expect(page.getByText(/Clouds, rain and visibility: ECMWF/)).toBeVisible();
  await page.reload();
  await openSettings(page);
  await expect(clouds).not.toBeChecked();
});

test('the timeline draws the clouds, with a column in its table', async ({ page, weather }) => {
  weather.cover(spread);
  await page.goto(EVENING);
  const card = await showMore(page);
  await expect(card.getByTestId('cloud-band')).toHaveAttribute('d', /^M/);
  await card.getByText('Show as a table').click();
  await expect(card.getByRole('columnheader', { name: 'Clouds' })).toBeVisible();
  await expect(card.getByRole('cell', { name: '51% (11–91%)' }).first()).toBeVisible();
});

test('the map draws the clouds, credits the forecast, and drops them when switched off', async ({
  page,
  weather,
  allowConsoleError,
}) => {
  // Playwright's own screenshots add an empty style to the page in Safari's engine.
  if (!isChromium(page)) {
    allowConsoleError('Refused to apply a stylesheet');
    allowConsoleError('style-src-elem inline');
  }
  weather.cover(() => 100);
  await page.goto(EVENING);
  const map = mapRegion(page);
  await expect(credits(page).getByRole('link', { name: 'Open-Meteo' })).toBeVisible();
  // The clouds are drawn a moment after the forecast: wait for their points.
  await expect
    .poll(() => weather.requests.filter((url) => url.includes('ensemble_mean')).length, {
      timeout: 15_000,
    })
    .toBeGreaterThan(0);
  // A point costs one call of the quota: at most 80 a request, and none twice.
  const asked = weather.requests
    .filter((url) => url.includes('ensemble_mean'))
    .map((url) => {
      const { searchParams } = new URL(url);
      const longitudes = searchParams.get('longitude')?.split(',') ?? [];
      return (searchParams.get('latitude') ?? '')
        .split(',')
        .map((lat, k) => `${lat} ${longitudes[k]}`);
    });
  expect(Math.max(...asked.map((points) => points.length))).toBeLessThanOrEqual(80);
  expect(new Set(asked.flat()).size).toBe(asked.flat().length);
  // A far part of the map, clear of the Moon's lines, of the buttons and of the dark behind the date
  // and time: overcast, so lighter than without clouds.
  const corner = async () => {
    const box = await boxOf(map);
    const clip = {
      x: box.x + box.width * 0.7,
      y: box.y + box.height * 0.15,
      width: 60,
      height: 60,
    };
    const png = (await page.screenshot({ clip })).toString('base64');
    // The mean of the pixels' blue, read by the browser itself.
    return page.evaluate<number>(`(async () => {
      const image = new Image();
      image.src = 'data:image/png;base64,${png}';
      await image.decode();
      const context = new OffscreenCanvas(60, 60).getContext('2d');
      context.drawImage(image, 0, 0);
      const blue = context.getImageData(0, 0, 60, 60).data.filter((_, k) => k % 4 === 2);
      return blue.reduce((a, b) => a + b, 0) / blue.length;
    })()`);
  };
  let cloudy = 0;
  await expect
    .poll(
      async () => {
        const before = cloudy;
        cloudy = await corner();
        return cloudy > 60 && Math.abs(cloudy - before) < 1;
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  await openSettings(page);
  await page.getByRole('checkbox', { name: 'Clouds' }).uncheck();
  await closeCard(page);
  await expect(backdrop(page)).toHaveCSS('opacity', '0');
  await expect.poll(corner).toBeLessThan(cloudy - 10);
});

test('beyond the forecast the map asks for no clouds', async ({ page, weather }) => {
  await page.goto(`/?${PARIS}&t=2027-01-12T20:00:00Z`);
  await showMore(page);
  await expect(legend(page)).toContainText('Clouds: no forecast available');
  await page.waitForTimeout(1500);
  expect(weather.requests.filter((url) => url.includes('ensemble_mean'))).toEqual([]);
});
