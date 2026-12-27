import type { Page } from '@playwright/test';
import {
  boxOf,
  closeCard,
  ELEVATION_M,
  expect,
  GEOCODING_URL,
  openDrawer,
  openPlace,
  PARIS,
  placeCard,
  placeName,
  placePill,
  settled,
  showMore,
  tape,
  test,
} from './support';

const elevationField = { name: 'Elevation', exact: true } as const;
const START = '/?t=2026-12-23T22:00:00Z';

/** Searches for "Paris" (stubbed: eight of them) and picks the one in `region`. */
async function choose(page: Page, region: string) {
  const card = await openPlace(page);
  await card.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await card.getByRole('button', { name: 'Search' }).click();
  await card.getByRole('button', { name: new RegExp(`^Paris\\s*${region}`) }).click();
}

test('searching a place updates observer, elevation and URL', async ({ page }) => {
  await page.goto(START);
  const card = await openPlace(page);
  const search = card.getByRole('searchbox', { name: 'Find a place' });
  // No street addresses: the search (GeoNames data) doesn't know them.
  await expect(search).toHaveAttribute('placeholder', 'City, village or mountain');
  // Nothing to search for yet.
  await expect(card.getByRole('button', { name: 'Search' })).toHaveCount(0);
  await search.fill('Paris');
  await card.getByRole('button', { name: 'Search' }).click();
  await expect(card.getByText('8 places found')).toBeAttached();
  await expect(card.getByRole('link', { name: 'GeoNames' })).toBeVisible();
  await card.getByRole('button', { name: /^Paris\s*Île-de-France Region, France$/ }).click();
  // The card shrinks back into the button, with the new name on it.
  await expect(card).toBeHidden();
  await expect(placePill(page)).toBeFocused();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
  await expect(page).toHaveURL(/lat=48\.85341/);
  await expect(page).toHaveURL(/lon=2\.3488/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));

  await openPlace(page);
  await expect(search).toHaveValue('');
  await openDrawer(page, 'Coordinates');
  await expect(card.getByRole('textbox', elevationField)).toHaveValue(String(ELEVATION_M));
  // Submitting the untouched coordinates is a no-op: the place keeps its name.
  await card.getByRole('button', { name: 'Apply' }).click();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
});

test('coordinates typed by hand move the place, and close the card', async ({ page }) => {
  await page.goto(`/?${PARIS}`);
  const card = await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await card.getByRole('textbox', { name: 'Latitude' }).fill('45.9237');
  await card.getByRole('textbox', { name: 'Longitude' }).fill('6.8694');
  await card.getByRole('button', { name: 'Apply' }).click();
  await expect(card).toBeHidden();
  await expect(placeName(page)).toHaveText('45.9237° N, 6.8694° E');
});

test('the last places chosen by name are at hand, but for the one shown', async ({ page }) => {
  await page.goto(START);
  await openPlace(page);
  const atHand = page.getByRole('list', { name: 'Places at hand' });
  await expect(atHand.getByRole('button', { name: /^Paris/ })).toHaveCount(0);
  await closeCard(page);
  await choose(page, 'Île-de-France');
  await expect(placeName(page)).toHaveText(/France$/);
  await choose(page, 'Texas');
  await expect(placeName(page)).toHaveText(/Texas, United States$/);

  // Someone's link is not a place of yours; what you chose is still there on the next visit.
  await page.goto('/?lat=45.19&lon=5.72&elev=212&place=Grenoble');
  await expect(placeName(page)).toHaveText('Grenoble');
  await openPlace(page);
  await expect(atHand.getByRole('button', { name: /^Paris/ })).toHaveText([
    /United States$/,
    /France$/,
  ]);
  await atHand.getByRole('button', { name: /^Paris\s*France$/ }).click();
  await expect(placeCard(page)).toBeHidden();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
  await expect(page).toHaveURL(/lat=48\.85341.*elev=36/);
  await openPlace(page);
  await expect(atHand.getByRole('button', { name: /^Paris/ })).toHaveText([/United States$/]);
});

test('on a phone the card opens over its button: the pin stays where it is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/?${PARIS}`);
  const pin = placePill(page).locator('svg').first();
  const before = await boxOf(pin);
  const corner = await boxOf(placePill(page));
  const card = await openPlace(page);
  expect(await boxOf(pin)).toEqual(before);
  await expect.poll(async () => (await boxOf(card)).x).toBe(corner.x);
  expect((await boxOf(card)).y).toBe(corner.y);
  // The pin and what is typed are on one line.
  const field = await boxOf(card.getByRole('searchbox', { name: 'Find a place' }));
  expect(Math.abs(field.y + field.height / 2 - (before.y + before.height / 2))).toBeLessThanOrEqual(
    2,
  );
});

for (const [name, width, height] of [
  ['a laptop', 1440, 900],
  ['an iPad', 820, 1180],
  ['an iPad on its side', 1180, 820],
] as const) {
  test(`on ${name} the place is right above the date, and its card grows up from there`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/?${PARIS}`);
    const pill = await settled(placePill(page));
    const date = await settled(tape(page, 'Date'));
    const time = await settled(tape(page, 'Time'));
    // One group, in the middle.
    const gap = date.y - (pill.y + pill.height);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(12);
    const middle = ({ x, width: w }: { x: number; width: number }) => x + w / 2;
    expect(Math.abs(middle(pill) - middle(date))).toBeLessThanOrEqual(1);
    expect(Math.abs(middle(pill) - middle(time))).toBeLessThanOrEqual(1);

    const card = await openPlace(page);
    const open = await boxOf(card);
    expect(open.y + open.height).toBeCloseTo(pill.y + pill.height, 0);
    expect(Math.abs(middle(open) - middle(pill))).toBeLessThanOrEqual(1);
    // The search is where the name was, with the pin at its start.
    const field = await boxOf(card.getByRole('searchbox', { name: 'Find a place' }));
    expect(Math.abs(field.y + field.height / 2 - (pill.y + pill.height / 2))).toBeLessThanOrEqual(
      2,
    );
    const pin = await settled(placePill(page).locator('svg').first());
    expect(pin.x).toBeGreaterThan(open.x);
    expect(pin.x + pin.width).toBeLessThanOrEqual(field.x);
  });
}

for (const [name, width, height] of [
  ['a low window', 1024, 600],
  ['a phone on its side', 844, 390],
] as const) {
  test(`in ${name} a long list scrolls inside the card, and the search stays`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route(`${GEOCODING_URL}**`, (route) =>
      route.fulfill({
        json: {
          results: Array.from({ length: 10 }, (_, i) => ({
            id: i + 1,
            name: `Paris ${String(i + 1)}`,
            latitude: 10 + i,
            longitude: 10 + i,
            country: 'Somewhere',
          })),
        },
      }),
    );
    await page.goto(`/?${PARIS}`);
    const card = await openPlace(page);
    const field = card.getByRole('searchbox', { name: 'Find a place' });
    await field.fill('Paris');
    await field.press('Enter');
    const last = card.getByRole('button', { name: /^Paris 10/ });
    await expect(last).toBeVisible();
    const box = await boxOf(card.locator('> *'));
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await expect(field).toBeInViewport({ ratio: 1 });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
  });
}

test('shows a clear message when place search fails', async ({ page, allowConsoleError }) => {
  // A failed fetch logs a network error in the console by design; not an app error.
  allowConsoleError('net::ERR_INTERNET_DISCONNECTED');
  await page.route(`${GEOCODING_URL}**`, (route) => route.abort('internetdisconnected'));
  await page.goto('/');
  const card = await openPlace(page);
  await card.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await card.getByRole('button', { name: 'Search' }).click();
  await expect(card.getByText(/Couldn't reach the place search/)).toBeVisible();
});

test('looks up elevation when a link has coordinates but no elevation', async ({ page }) => {
  await page.goto('/?lat=48.8566&lon=2.3522&t=2026-12-23T22:00:00Z');
  await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await expect(page.getByRole('textbox', elevationField)).toHaveValue(String(ELEVATION_M));
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
});

test('keeps the elevation unknown, not 0 m, when the lookup fails', async ({
  page,
  allowConsoleError,
}) => {
  allowConsoleError('net::ERR_INTERNET_DISCONNECTED');
  await page.route('https://api.open-meteo.com/v1/elevation**', (route) =>
    route.abort('internetdisconnected'),
  );
  await page.goto('/?lat=27.98&lon=86.92&t=2026-12-23T22:00:00Z');
  await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await expect(page.getByText(/Couldn't reach the elevation service/)).toBeVisible();
  await closeCard(page);
  await showMore(page);
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('elevation')).toHaveText('Not known: computed for sea level');
  // A link shared now must still say "unknown" (no elev), not a made-up 0 m.
  expect(new URL(page.url()).searchParams.has('elev')).toBe(false);
});

test.describe('with location access', () => {
  test.use({
    geolocation: { latitude: 45.8326, longitude: 6.8652 },
    permissions: ['geolocation'],
  });

  test('“Where I am” in the card goes there', async ({ page }) => {
    await page.goto(`/?${PARIS}`);
    const card = await openPlace(page);
    await card.getByRole('button', { name: 'Where I am' }).click();
    await expect(card).toBeHidden();
    await expect(page).toHaveURL(/lat=45\.8326.*lon=6\.8652/);
    await expect(placeName(page)).toHaveText('45.8326° N, 6.8652° E');
  });
});

test('without location access, “Where I am” says so in the card', async ({ page }) => {
  await page.goto(`/?${PARIS}`);
  const card = await openPlace(page);
  await card.getByRole('button', { name: 'Where I am' }).click();
  await expect(card.getByText(/Location access is off/)).toBeVisible();
  await expect(card).toBeVisible();
});
