import { boxOf, clearIn, expect, PARIS, pill, test } from './support';

/** Paris, the evening before the December full Moon: a great Moon, 15 days of forecast. */
const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

for (const [clear, arrow, headline] of [
  [46, 'Good', 'Great night to see the Moon'],
  [23, 'Uncertain', 'Great night, if the clouds hold off'],
  [3, 'Poor', 'Poor time: clouds are likely'],
] as const) {
  test(`${clear} clear runs of 51: the ${arrow.toLowerCase()} arrow`, async ({ page, weather }) => {
    weather.cover(clearIn(clear));
    await page.goto(EVENING);
    const verdict = page.getByRole('region', { name: 'Viewing verdict' });
    await expect(verdict).toContainText(headline);
    await expect(verdict).toContainText(`${Math.round((100 * clear) / 51)}% chance of clear sky`);
    await expect(verdict.getByRole('img', { name: arrow })).toBeVisible();
  });
}

test('a cloudy night suggests the next clear one, and goes there', async ({ page, weather }) => {
  weather.cover((time) => (time.getTime() < Date.parse('2026-12-25T12:00:00Z') ? 95 : 5));
  await page.goto(EVENING);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await expect(verdict).toContainText('Poor time: clouds are likely');
  await verdict.getByRole('button', { name: /^Try Fri 25 Dec 2026/ }).click();
  await expect(verdict).toContainText('100% chance of clear sky');
  await expect(verdict.getByRole('img', { name: 'Good' })).toBeVisible();
});

test('past the forecast, and when the weather fails, the clouds are said to be unknown', async ({
  page,
  weather,
  allowConsoleError,
}) => {
  await page.goto(`/?${PARIS}&t=2027-01-20T20:00:00Z`);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await expect(verdict).toContainText('clouds not known yet');
  await expect(verdict.getByRole('img', { name: 'Uncertain' })).toBeVisible();

  allowConsoleError('503');
  weather.status(503);
  await page.goto('/?lat=45.76&lon=4.84&elev=173&t=2026-12-23T20:00:00Z');
  await expect(verdict).toContainText('the cloud forecast couldn’t load');
  await expect(verdict.getByRole('img', { name: 'Uncertain' })).toBeVisible();
});

for (const width of [1280, 1440]) {
  test(`the verdict is centred on a ${width} px screen, clear of the pills`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(EVENING.replace('place=Paris', 'place=Grenoble'));
    const verdict = page.getByRole('region', { name: 'Viewing verdict' });
    await expect(verdict).toContainText('100% chance of clear sky');
    const box = await verdict.boundingBox();
    const time = await pill(page, 'Time').boundingBox();
    if (!box || !time) throw new Error('not on screen');
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(4);
    expect(box.x).toBeGreaterThanOrEqual(time.x + time.width + 8);
    // The place's name is whole: nothing cut off.
    const name = page.getByTestId('place-name');
    const [whole, room] = await Promise.all([boxOf(name), boxOf(name.locator('..'))]);
    expect(whole.width).toBeLessThanOrEqual(room.width);
  });
}

test('between tablet and laptop the verdict takes the room the pills leave', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(EVENING);
  const box = await page.getByRole('region', { name: 'Viewing verdict' }).boundingBox();
  const time = await pill(page, 'Time').boundingBox();
  const gear = await page.getByRole('button', { name: 'Settings', exact: true }).boundingBox();
  if (!box || !time || !gear) throw new Error('not on screen');
  expect(box.x).toBeGreaterThanOrEqual(time.x + time.width + 8);
  expect(box.x + box.width).toBeLessThanOrEqual(gear.x);
});
