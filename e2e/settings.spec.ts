import {
  boxOf,
  centreOf,
  ELEVATION_M,
  expect,
  mapRegion,
  markerOffsetFromCentre,
  openDrawer,
  openPill,
  openSettings,
  PARIS,
  pill,
  pillPanel,
  placeName,
  showMore,
  test,
  openMoonInfo,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

test('typed text survives closing the panel and crossing to a phone and back', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  let panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Lyon');
  await openDrawer(page, 'Manual location');
  await panel.getByRole('textbox', { name: 'Latitude' }).fill('45.76');
  // An open panel takes the card's place: the observer stays centred in the free map.
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);

  await page.keyboard.press('Escape');
  panel = await openPill(page, 'Place');
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 844 });
  panel = await openPill(page, 'Place');
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1280, height: 720 });
  panel = await openPill(page, 'Place');
  await expect(panel.getByRole('searchbox', { name: 'Find a place' })).toHaveValue('Lyon');
  await expect(panel.getByRole('textbox', { name: 'Latitude' })).toHaveValue('45.76');
});

test('closing the place panel during a recentre still ends with the observer centred', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const canvas = mapRegion(page).locator('canvas');
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  // Pan well away, so the recentre is a real flight.
  const from = await centreOf(canvas);
  await page.mouse.move(from.x + 200, from.y - 120);
  await page.mouse.down();
  await page.mouse.move(from.x + 450, from.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);

  const panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await page.keyboard.press('Escape');
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('without Element.checkVisibility (Safari before 17.4) the map still pads around the card', async ({
  page,
}) => {
  await page.addInitScript({ content: 'delete Element.prototype.checkVisibility;' });
  await page.goto(PARIS_EVENING);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  await openPill(page, 'Time');
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('the gear closes an open pill panel: one thing open at a time', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await openPill(page, 'Place');
  const menu = await openSettings(page);
  await expect(pillPanel(page, 'Place')).toBeHidden();
  await expect(pill(page, 'Place')).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeVisible();
});

test('a pill opened from the keyboard closes the Settings', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-12-23T20:00:00Z`);
  const menu = await openSettings(page);
  await page.getByRole('button', { name: /^Place:/ }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Place', exact: true })).toBeVisible();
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
  const panel = await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
  const elevation = panel.getByRole('textbox', { name: 'Elevation' });
  await expect(elevation).toHaveValue('35');

  const menu = await openSettings(page);
  await menu.getByText('mi, ft', { exact: true }).click();
  await expect(page.getByTestId('distance')).toContainText(' mi');
  await page.keyboard.press('Escape');
  await openPill(page, 'Place');
  await expect(elevation).toHaveValue('115');
  await expect(placeName(page)).toHaveText('Paris');
  await page.keyboard.press('Escape');
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('elevation')).toHaveText('115 ft');
  // The link stays in metres: units are a personal preference, not shared state.
  await expect(page).toHaveURL(/elev=35/);

  await page.reload();
  await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
  await expect(page.getByRole('textbox', { name: 'Elevation' })).toHaveValue('115');
  await openSettings(page);
  await expect(page.getByRole('radio', { name: 'mi, ft' })).toBeChecked();
});

test('the gear’s Settings hide the verdict and the moonlight, remembered on this device', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const verdict = page.getByRole('region', { name: 'Viewing verdict' });
  await expect(verdict).toBeVisible();
  // The strength MoonLight sets on the root element's inline style.
  const moonLight = async () =>
    /--moon-light:\s*([\d.]+)/.exec((await page.locator('html').getAttribute('style')) ?? '')?.[1];
  // 21:00 in Paris, a day before full moon: well up and bright.
  await expect.poll(moonLight).toMatch(/^0\.[1-9]|^1$/);

  const menu = await openSettings(page);
  await expect(menu.getByRole('switch')).toHaveCount(4); // verdict, moonlight, Alps, refraction
  await menu.getByRole('switch', { name: 'Viewing verdict' }).uncheck();
  await expect(verdict).toHaveCount(0);
  await menu.getByRole('switch', { name: 'Moonlight' }).uncheck();
  await expect.poll(moonLight).toBe('0');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();

  await page.reload();
  await expect(page.getByTestId('moon-glance')).toBeVisible();
  await expect(verdict).toHaveCount(0);
  await expect.poll(moonLight).toBe('0');
  await openSettings(page);
  await expect(page.getByRole('switch', { name: 'Viewing verdict' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Moonlight' })).not.toBeChecked();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the time opens as a sheet from the bottom, with the observer still in view above it', async ({
    page,
  }) => {
    await page.goto(PARIS_EVENING);
    await expect(pill(page, 'Time')).toContainText('23 Dec, 21:00');
    // The verdict heads the Moon card on a phone, behind More info.
    const card = await openMoonInfo(page);
    await expect(card.getByTestId('verdict')).toBeVisible();

    const sheet = await openPill(page, 'Time');
    await expect(card).toBeHidden();
    const observer = mapRegion(page).getByRole('img', { name: 'Observer' });
    await expect
      .poll(async () => {
        const [marker, top] = await Promise.all([centreOf(observer), boxOf(sheet)]);
        return marker.y > 0 && marker.y < top.y;
      })
      .toBe(true);
    await expect(observer).toBeInViewport();

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(pill(page, 'Time')).toBeFocused();
    await expect(card).toBeVisible();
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
