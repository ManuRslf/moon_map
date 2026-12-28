import {
  centreOf,
  closeCard,
  ELEVATION_M,
  expect,
  mapRegion,
  markerOffsetFromCentre,
  openDrawer,
  openInfo,
  openPlace,
  openSettings,
  PARIS,
  placeCard,
  placeName,
  placePill,
  showMore,
  test,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

test('typed text survives closing the card and crossing to a phone and back', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  const panel = await openPlace(page);
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Lyon');
  await openDrawer(page, 'Coordinates');
  await panel.getByRole('textbox', { name: 'Latitude' }).fill('45.76');

  await closeCard(page);
  await openPlace(page);
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
  await closeCard(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await openPlace(page);
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
  await closeCard(page);

  await page.setViewportSize({ width: 1280, height: 720 });
  await openPlace(page);
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
});

test('another card opened during a flight still ends with the observer centred', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const canvas = mapRegion(page).locator('canvas');
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  // Pan well away, so the recentre is a real flight.
  const from = await centreOf(canvas);
  await page.mouse.move(from.x + 100, from.y - 120);
  await page.mouse.down();
  await page.mouse.move(from.x + 350, from.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);

  const panel = await openPlace(page);
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s*Île-de-France Region, France$/ }).click();
  await openInfo(page);
  await closeCard(page);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('without Element.checkVisibility (Safari before 17.4) the map still pads around the card', async ({
  page,
}) => {
  await page.addInitScript({ content: 'delete Element.prototype.checkVisibility;' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(PARIS_EVENING);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  await openInfo(page);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('the place opened from the keyboard closes the Settings', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const menu = await openSettings(page);
  await placePill(page).press('Enter');
  await expect(placeCard(page)).toBeVisible();
  await expect(menu).toBeHidden();
});

test('the Settings offer only what works, and the map has no 3D button', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await expect(page.getByRole('button', { name: /3D/ })).toHaveCount(0);
  const menu = await openSettings(page);
  await expect(menu.getByRole('checkbox', { name: 'Clouds' })).toBeVisible();
  await expect(menu.getByText(/later version/)).toHaveCount(0);
  await expect(menu.locator('input:disabled')).toHaveCount(0);
});

test('units switch distances and elevations, and are remembered on this device', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  await showMore(page);
  await expect(page.getByTestId('distance')).toContainText(' km');
  await closeCard(page);
  const panel = await openPlace(page);
  await openDrawer(page, 'Coordinates');
  const elevation = panel.getByRole('textbox', { name: 'Elevation' });
  await expect(elevation).toHaveValue('35');
  await closeCard(page);

  const menu = await openSettings(page);
  await menu.getByText('mi, ft', { exact: true }).click();
  await closeCard(page);
  await openPlace(page);
  await expect(elevation).toHaveValue('115');
  await expect(placeName(page)).toHaveText('Paris');
  await closeCard(page);
  await openInfo(page);
  await expect(page.getByTestId('distance')).toContainText(' mi');
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('elevation')).toHaveText('115 ft');
  // The link stays in metres: units are a personal preference, not shared state.
  await expect(page).toHaveURL(/elev=35/);

  await page.reload();
  await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await expect(page.getByRole('textbox', { name: 'Elevation' })).toHaveValue('115');
  await closeCard(page);
  await openSettings(page);
  await expect(page.getByRole('radio', { name: 'mi, ft' })).toBeChecked();
});

test('the gear’s Settings hide the verdict and the moonlight, remembered on this device', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await openInfo(page);
  await expect(verdict).toBeVisible();
  await closeCard(page);
  // The strength MoonLight sets on the root element's inline style.
  const moonLight = async () =>
    /--moon-light:\s*([\d.]+)/.exec((await page.locator('html').getAttribute('style')) ?? '')?.[1];
  // 21:00 in Paris, a day before full moon: well up and bright.
  await expect.poll(moonLight).toMatch(/^0\.[1-9]|^1$/);

  const menu = await openSettings(page);
  await expect(menu.getByRole('switch')).toHaveCount(5); // verdict, moonlight, tick, Alps, refraction
  await menu.getByRole('switch', { name: 'Viewing verdict' }).uncheck();
  await menu.getByRole('switch', { name: 'Moonlight' }).uncheck();
  await expect.poll(moonLight).toBe('0');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();

  await page.reload();
  await openInfo(page);
  await expect(page.getByTestId('moon-glance')).toBeVisible();
  await expect(verdict).toHaveCount(0);
  await expect.poll(moonLight).toBe('0');
  await closeCard(page);
  await openSettings(page);
  await expect(page.getByRole('switch', { name: 'Viewing verdict' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Moonlight' })).not.toBeChecked();
});

test.describe('with location access', () => {
  test.use({
    geolocation: { latitude: 45.8326, longitude: 6.8652 },
    permissions: ['geolocation'],
  });

  test('“Use my location” makes the device position the observer', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    await page.getByRole('button', { name: 'Use my location' }).click();
    await expect(page).toHaveURL(/lat=45\.8326/);
    await expect(page).toHaveURL(/lon=6\.8652/);
    await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
    await expect(placeName(page)).toHaveText('45.8326° N, 6.8652° E');
  });
});
