import {
  ELEVATION_M,
  GEOCODING_URL,
  expect,
  openDrawer,
  openPill,
  placeName,
  showMore,
  test,
} from './support';

const elevationField = { name: 'Elevation', exact: true } as const;

test('searching a place updates observer, elevation and URL', async ({ page }) => {
  await page.goto('/?t=2026-12-23T22:00:00Z');
  const panel = await openPill(page, 'Place');
  const search = panel.getByRole('searchbox', { name: 'Find a place' });
  // No street addresses: the search (GeoNames data) doesn't know them.
  await expect(search).toHaveAttribute('placeholder', 'City, village or mountain…');
  await search.fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await expect(panel.getByText('8 places found. Pick one.')).toBeVisible();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
  await openDrawer(page, 'Manual location');
  await expect(panel.getByRole('textbox', elevationField)).toHaveValue(String(ELEVATION_M));
  await expect(page).toHaveURL(/lat=48\.85341/);
  await expect(page).toHaveURL(/lon=2\.3488/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  // Submitting the untouched coordinates is a no-op: the place keeps its name.
  await panel.getByRole('button', { name: 'Apply' }).click();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
});

test('shows a clear message when place search fails', async ({ page, allowConsoleError }) => {
  // A failed fetch logs a network error in the console by design; not an app error.
  allowConsoleError('net::ERR_INTERNET_DISCONNECTED');
  await page.route(`${GEOCODING_URL}**`, (route) => route.abort('internetdisconnected'));
  await page.goto('/');
  const panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await expect(panel.getByText(/Couldn't reach the place search/)).toBeVisible();
});

test('looks up elevation when a link has coordinates but no elevation', async ({ page }) => {
  await page.goto('/?lat=48.8566&lon=2.3522&t=2026-12-23T22:00:00Z');
  await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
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
  await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
  await expect(page.getByText(/Couldn't reach the elevation service/)).toBeVisible();
  await page.keyboard.press('Escape');
  await showMore(page);
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('elevation')).toHaveText('Not known: computed for sea level');
  // A link shared now must still say "unknown" (no elev), not a made-up 0 m.
  expect(new URL(page.url()).searchParams.has('elev')).toBe(false);
});
