import { expect, PARIS, test } from './support';

test('shows the Moon position matching JPL Horizons for a shared Paris link', async ({ page }) => {
  // Horizons (airless): azimuth 128.551°, elevation 60.596°.
  await page.goto(`/?${PARIS}&t=2026-12-23T22:00:00Z&refr=0`);
  await expect(page.getByRole('heading', { level: 2, name: 'Paris' })).toBeVisible();
  await expect(page.getByTestId('azimuth')).toContainText('128.6°');
  await expect(page.getByTestId('altitude')).toHaveText('+60.6°');
  await expect(page.getByTestId('horizon-state')).toContainText('above the horizon');
  await expect(page.getByText('Wednesday 23 December 2026 at 23:00')).toBeVisible();
});

test('refraction toggle lifts a Moon on the horizon above it', async ({ page }) => {
  // Horizons: airless −0.148°, refracted +0.357°.
  await page.goto(`/?${PARIS}&t=2026-12-24T16:20:00Z&refr=0`);
  await expect(page.getByTestId('altitude')).toHaveText('−0.1°');
  await expect(page.getByTestId('horizon-state')).toContainText('below the horizon');
  await page.getByRole('switch', { name: 'Include atmospheric refraction' }).check();
  await expect(page.getByTestId('altitude')).toHaveText('+0.4°');
  await expect(page.getByTestId('horizon-state')).toContainText('above the horizon');
  await expect(page).toHaveURL(/refr=1/);
});

test('says when the Moon stays up all day (Tromsø, January 2027)', async ({ page }) => {
  await page.goto('/?lat=69.6492&lon=18.9553&elev=10&t=2027-01-20T12:00:00Z&refr=1');
  await expect(page.getByTestId('all-day')).toHaveText('The Moon stays above the horizon all day.');
});
