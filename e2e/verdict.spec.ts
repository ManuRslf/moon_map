import { boxOf, clearIn, expect, PARIS, pill, test } from './support';

/** Paris, the evening before the December full Moon: a great Moon, 15 days of forecast. */
const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

for (const [clear, answer, headline] of [
  [46, 'Good', 'Great time to see the Moon'],
  [23, 'Uncertain', 'Clouds may hide the Moon'],
  [3, 'Poor', 'Probably too cloudy'],
] as const) {
  test(`${clear} clear runs of 51: ${answer.toLowerCase()}`, async ({ page, weather }) => {
    weather.cover(clearIn(clear));
    await page.goto(EVENING);
    const verdict = page.getByRole('region', { name: 'Viewing verdict' });
    await expect(verdict).toContainText(headline);
    await expect(verdict).toContainText(`${Math.round((100 * clear) / 51)}% chance of clear sky`);
    await expect(verdict.getByRole('img', { name: answer })).toBeVisible();
  });
}

const FOG = { visibilityM: 200, code: 45 };
const VEIL = { low: 0, mid: 5, high: 90, rainMm: 0, code: 3 };
const MORNING = '2026-12-28T08:00:00Z';
const DUSK = '2026-12-28T07:30:00Z';
const NIGHT = '2026-12-23T20:00:00Z';

/** The picture for each situation: when, how many of the 51 runs are clear, the rest of the weather. */
for (const [scene, sky, headline, time, clear, layers] of [
  ['clear', 'night', 'Great time to see the Moon', NIGHT, 51, {}],
  ['clear', 'twilight', 'Great time to see the Moon', DUSK, 51, {}],
  ['clear', 'day', 'Visible but pale in daylight', MORNING, 51, {}],
  ['horizon', 'night', 'Good time to see the Moon', '2026-12-24T17:30:00Z', 51, {}],
  ['some-clouds', 'night', 'Clouds may hide the Moon', NIGHT, 23, {}],
  ['some-clouds', 'day', 'Clouds may hide the Moon', MORNING, 23, {}],
  ['thin-clouds', 'night', 'Thin clouds may dim the Moon', NIGHT, 3, VEIL],
  ['fog', 'night', 'Fog may hide the Moon', NIGHT, 51, FOG],
  ['fog', 'day', 'Probably too foggy', MORNING, 3, FOG],
  ['covered', 'night', 'Probably too cloudy', NIGHT, 3, { code: 3 }],
  ['rain', 'night', 'Probably too cloudy', NIGHT, 3, { code: 61 }],
  ['snow', 'twilight', 'Probably too cloudy', DUSK, 3, { code: 73 }],
  ['storm', 'day', 'Probably too cloudy', MORNING, 3, { code: 95 }],
  ['unknown', 'night', 'Great time if the sky is clear', '2027-01-22T20:00:00Z', 51, {}],
  ['not-up', 'night', 'The Moon is not up', '2026-12-26T17:00:00Z', 51, {}],
  ['too-low', 'night', 'The Moon is too low', '2026-12-26T19:30:00Z', 51, FOG],
  ['too-thin', 'twilight', 'The Moon is too thin', '2027-01-09T16:30:00Z', 51, {}],
] as const) {
  test(`the picture: ${scene}, ${sky}, "${headline}"`, async ({ page, weather }) => {
    weather.cover(clearIn(clear));
    weather.layers(layers);
    await page.goto(`/?${PARIS}&t=${time}`);
    const verdict = page.getByRole('region', { name: 'Viewing verdict' });
    await expect(verdict).toContainText(headline);
    const picture = verdict.locator('[data-scene]');
    await expect(picture).toHaveAttribute('data-scene', scene);
    await expect(picture).toHaveAttribute('data-sky', sky);
  });
}

const SYDNEY = 'lat=-33.8688&lon=151.2093&elev=20&place=Sydney';

test('the Moon in the picture is lit on the side it is now, mirrored in the south', async ({
  page,
}) => {
  const lit = page.locator('[data-scene="clear"] path[d^="M 0 -11.5"]');
  for (const [place, time, mirrored] of [
    [PARIS, '2026-12-22T20:00:00Z', false], // before the full Moon: lit on the right
    [PARIS, '2026-12-28T02:00:00Z', true], // after it: on the left
    [SYDNEY, '2026-12-22T12:00:00Z', true],
  ] as const) {
    await page.goto(`/?${place}&t=${time}`);
    await expect(lit).toBeVisible();
    expect((await lit.getAttribute('transform')) !== null).toBe(mirrored);
  }
});

test('a cloudy night suggests the next clear one, and goes there', async ({ page, weather }) => {
  weather.cover((time) => (time.getTime() < Date.parse('2026-12-25T12:00:00Z') ? 95 : 5));
  await page.goto(EVENING);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await expect(verdict).toContainText('Probably too cloudy');
  await verdict.getByRole('button', { name: /^Next good time Fri 25 Dec, / }).click();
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
  await expect(verdict).toContainText('Clouds not known yet');
  await expect(verdict.getByRole('img', { name: 'Uncertain' })).toBeVisible();

  allowConsoleError('503');
  weather.status(503);
  await page.goto('/?lat=45.76&lon=4.84&elev=173&t=2026-12-23T20:00:00Z');
  await expect(verdict).toContainText('Cloud forecast couldn’t load');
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
