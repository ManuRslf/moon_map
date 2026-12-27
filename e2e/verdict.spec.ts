import { boxOf, clearIn, expect, moonCard, openInfo, PARIS, test } from './support';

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
    await openInfo(page);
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
    await openInfo(page);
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
  const lit = moonCard(page).locator('[data-scene="clear"] path[d^="M 0 -11.5"]');
  for (const [place, time, mirrored] of [
    [PARIS, '2026-12-22T20:00:00Z', false], // before the full Moon: lit on the right
    [PARIS, '2026-12-28T02:00:00Z', true], // after it: on the left
    [SYDNEY, '2026-12-22T12:00:00Z', true],
  ] as const) {
    await page.goto(`/?${place}&t=${time}`);
    await openInfo(page);
    await expect(lit).toBeVisible();
    expect((await lit.getAttribute('transform')) !== null).toBe(mirrored);
  }
});

test('a cloudy night suggests the next clear one, and goes there', async ({ page, weather }) => {
  weather.cover((time) => (time.getTime() < Date.parse('2026-12-25T12:00:00Z') ? 95 : 5));
  await page.goto(EVENING);
  await openInfo(page);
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
  await openInfo(page);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await expect(verdict).toContainText('Clouds not known yet');
  await expect(verdict.getByRole('img', { name: 'Uncertain' })).toBeVisible();

  allowConsoleError('503');
  weather.status(503);
  await page.goto('/?lat=45.76&lon=4.84&elev=173&t=2026-12-23T20:00:00Z');
  await openInfo(page);
  await expect(verdict).toContainText('Cloud forecast couldn’t load');
  await expect(verdict.getByRole('img', { name: 'Uncertain' })).toBeVisible();
});

for (const width of [320, 390, 1280]) {
  test(`on a ${width} px screen Close covers neither the headline nor the info icon`, async ({
    page,
    weather,
  }) => {
    // Low in the sky and cloudy: the longest answer.
    weather.cover(clearIn(3));
    weather.layers(VEIL);
    await page.setViewportSize({ width, height: 800 });
    await page.goto(EVENING);
    const card = await openInfo(page);
    const verdict = card.getByRole('region', { name: 'Viewing verdict' });
    await expect(verdict).toContainText('Thin clouds may dim the Moon');
    const close = await boxOf(card.getByRole('button', { name: 'Close' }));
    const headline = await boxOf(verdict.getByText('Thin clouds may dim the Moon'));
    const info = await boxOf(verdict.locator('[tabindex="0"]').last());
    expect(headline.x + headline.width).toBeLessThanOrEqual(close.x + 8);
    // The icon in the middle of Close's button is 20 px high.
    expect(info.y).toBeGreaterThanOrEqual(close.y + close.height / 2 + 10);
    expect(info.x + info.width).toBeLessThanOrEqual(width);
  });
}
