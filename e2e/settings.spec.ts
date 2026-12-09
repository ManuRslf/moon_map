import {
  centreOf,
  ELEVATION_M,
  expect,
  mapRegion,
  markerOffsetFromCentre,
  openDrawer,
  panelToggle,
  PARIS,
  placeName,
  test,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

test('the settings panel collapses to a rail and reopens with the keyboard', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const settings = page.getByRole('complementary', { name: 'Settings' });
  await expect(settings.getByRole('searchbox', { name: 'Find a place' })).toBeVisible();
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);

  // Typed text survives collapsing (the panel stays mounted).
  await settings.getByRole('searchbox', { name: 'Find a place' }).fill('Lyon');
  await settings.getByRole('button', { name: 'Collapse settings' }).focus();
  await page.keyboard.press('Enter');
  const expand = settings.getByRole('button', { name: 'Show settings' });
  await expect(expand).toBeFocused();
  await expect(settings.getByRole('searchbox', { name: 'Find a place' })).toBeHidden();
  // The camera padding follows the narrower rail: the observer is centred in the larger view.
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);

  await settings.getByRole('button', { name: 'Find a place' }).focus();
  await page.keyboard.press('Enter');
  const search = settings.getByRole('searchbox', { name: 'Find a place' });
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('Lyon');
  await expect(settings.getByRole('button', { name: 'Collapse settings' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('collapsing the panel during a recentre still ends with the observer centred', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const settings = page.getByRole('complementary', { name: 'Settings' });
  const canvas = mapRegion(page).locator('canvas');
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  // Pan well away, so the recentre is a real flight.
  const from = await centreOf(canvas);
  await page.mouse.move(from.x + 200, from.y - 120);
  await page.mouse.down();
  await page.mouse.move(from.x + 450, from.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);

  await settings.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await settings.getByRole('button', { name: 'Search' }).click();
  await settings.getByRole('button', { name: /^Paris\s+Île-de-France, France$/ }).click();
  await settings.getByRole('button', { name: 'Collapse settings' }).click();
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('typed settings survive switching between the panel and the phone sheet', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await page.getByRole('searchbox', { name: 'Find a place' }).fill('Lyon');
  await openDrawer(page, 'Manual location');
  await page.getByRole('textbox', { name: 'Latitude' }).fill('45.76');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Settings' }).click();
  const sheet = page.getByRole('dialog', { name: 'Settings' });
  await expect(sheet.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(sheet.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1280, height: 720 });
  const panel = page.getByRole('complementary', { name: 'Settings' });
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
});

test('units switch distances and elevations, and are remembered on this device', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  await openDrawer(page, 'Manual location');
  await openDrawer(page, 'Display');
  const elevation = page.getByRole('textbox', { name: 'Elevation' });
  await expect(elevation).toHaveValue('35');
  await expect(page.getByTestId('distance')).toContainText(' km');

  await page.getByText('mi, ft', { exact: true }).click();
  await expect(elevation).toHaveValue('115');
  await expect(page.getByTestId('distance')).toContainText(' mi');
  await expect(placeName(page)).toHaveText('Paris');
  await panelToggle(page, 'Location').click();
  await expect(page.getByTestId('elevation')).toHaveText('115 ft');
  // The link stays in metres: units are a personal preference, not shared state.
  await expect(page).toHaveURL(/elev=35/);

  await page.reload();
  await openDrawer(page, 'Manual location');
  await openDrawer(page, 'Display');
  await expect(page.getByRole('textbox', { name: 'Elevation' })).toHaveValue('115');
  await expect(page.getByRole('radio', { name: 'mi, ft' })).toBeChecked();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('settings open in a bottom sheet from the bar and close with Escape', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    await expect(page.getByRole('complementary', { name: 'Settings' })).toHaveCount(0);
    const open = page.getByRole('button', { name: 'Settings' });
    await expect(page.getByText('21:00, Europe/Paris')).toBeVisible();

    await open.click();
    const sheet = page.getByRole('dialog', { name: 'Settings' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('searchbox', { name: 'Find a place' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(open).toBeFocused();
  });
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
