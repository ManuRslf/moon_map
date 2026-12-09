import { boxOf, expect, openDrawer, panelToggle, PARIS, test } from './support';

// Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
const PARIS_NOON = `/?${PARIS}&t=2026-12-23T11:00:00Z&refr=1`;

test('the verdict says when to look instead, and goes there', async ({ page }) => {
  await page.goto(PARIS_NOON);
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('Poor time to see the Moon: it is below the horizon.');
  await page.getByRole('button', { name: 'Try Wed 23 Dec 2026, 18:00' }).click();
  await expect(page).toHaveURL(/t=2026-12-23T17%3A00%3A00Z/);
  await expect(verdict).toHaveText(
    'Great night to see the Moon: 15° up in the north-east, 100% lit.',
  );
});

test('verdict and Moon start open, Location and Time collapsed; the choice is kept', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  const toggle = (title: string) => panelToggle(page, title);
  await expect(toggle('Viewing verdict')).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle('Moon')).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle('Location')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('time-summary')).toHaveText('12:00, Wed 23 Dec 2026');

  // The settings switch and the panel's own header drive the same state.
  await page.getByRole('switch', { name: 'Time' }).check();
  await expect(page.getByTestId('utc')).toHaveText('2026-12-23 11:00');
  await expect(page.getByTestId('sky')).toHaveText('Daylight');
  await toggle('Moon').click();
  await expect(page.getByRole('switch', { name: 'Moon' })).not.toBeChecked();
  await expect(page.getByTestId('altitude')).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('utc')).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Moon' })).not.toBeChecked();
});

test('the timeline expands below the map and comes back, keeping its span', async ({ page }) => {
  await page.goto(PARIS_NOON);
  const settings = page.getByRole('complementary', { name: 'Settings' });
  await settings.getByText('Week', { exact: true }).click();
  const { width: narrow } = await boxOf(page.getByTestId('altitude-chart'));

  await settings.getByRole('button', { name: 'Expand timeline' }).click();
  const dock = page.getByRole('region', { name: 'Timeline' });
  await expect(dock.getByTestId('altitude-chart')).toBeVisible();
  await expect(dock.getByRole('radio', { name: 'Week' })).toBeChecked();
  const { width: wide } = await boxOf(dock.getByTestId('altitude-chart'));
  expect(wide).toBeGreaterThan(narrow * 2);
  await expect(settings.getByText('Shown below the map.')).toBeVisible();

  await dock.getByRole('button', { name: 'Collapse timeline' }).click();
  await expect(dock).toHaveCount(0);
  await expect(settings.getByRole('radio', { name: 'Week' })).toBeChecked();
  // Back in the narrow settings, the chart is narrow again.
  await expect
    .poll(async () => (await boxOf(page.getByTestId('altitude-chart'))).width)
    .toBe(narrow);
  await expect(settings.getByRole('button', { name: 'Expand timeline' })).toBeFocused();

  // With the settings collapsed to the rail, focus lands on the button that reopens them.
  await settings.getByRole('button', { name: 'Expand timeline' }).click();
  await settings.getByRole('button', { name: 'Collapse settings' }).click();
  await dock.getByRole('button', { name: 'Collapse timeline' }).click();
  await expect(settings.getByRole('button', { name: 'Show settings' })).toBeFocused();
});

test('technical terms explain themselves on hover and on keyboard focus', async ({ page }) => {
  await page.goto(PARIS_NOON);
  const term = page.locator('dt').getByText('Altitude');
  const tip = page.getByRole('tooltip', {
    name: 'Angle above the horizon. Negative means below it.',
  });
  await term.hover();
  await expect(tip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();

  await term.focus();
  await expect(tip).toBeVisible();
  await expect(term).toHaveAccessibleDescription(
    'Angle above the horizon. Negative means below it.',
  );
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});

test('details wait in drawers; credits are in About and on the map', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await expect(page.getByRole('textbox', { name: 'Latitude' })).toHaveCount(0);
  await openDrawer(page, 'Manual location');
  await expect(page.getByRole('textbox', { name: 'Latitude' })).toHaveValue('48.8566');

  await openDrawer(page, 'About');
  await expect(page.getByRole('link', { name: 'Open-Meteo.com' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'NASA’s Scientific Visualization Studio' }),
  ).toBeVisible();
  // The map's own credit line stays on the map (the test style has no sources to credit).
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('MapLibre');
});
