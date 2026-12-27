import {
  closeCard,
  expect,
  openDrawer,
  openInfo,
  openSettings,
  PARIS,
  placeName,
  showMore,
  test,
} from './support';

test('shows the Moon position matching JPL Horizons for a shared Paris link', async ({ page }) => {
  // Horizons (airless): azimuth 128.551°, elevation 60.596°.
  await page.goto(`/?${PARIS}&t=2026-12-23T22:00:00Z&refr=0`);
  await expect(placeName(page)).toHaveText('Paris');
  await openInfo(page);
  // In words at a glance, in numbers with the details.
  await expect(page.getByTestId('moon-glance')).toHaveText(
    'In the south-eastHigh in the skyFull moon',
  );
  await showMore(page);
  await expect(page.getByTestId('azimuth')).toContainText('128.6°');
  await expect(page.getByTestId('altitude')).toHaveText('+60.6°');
  await expect(page.getByTestId('horizon-state')).toHaveText('Above the horizon');
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('local-time')).toHaveText('23:00, Wed 23 Dec 2026');
});

test('refraction toggle lifts a Moon on the horizon above it', async ({ page }) => {
  // Horizons: airless −0.148°, refracted +0.357°.
  await page.goto(`/?${PARIS}&t=2026-12-24T16:20:00Z&refr=0`);
  await showMore(page);
  await expect(page.getByTestId('altitude')).toHaveText('−0.1°');
  await expect(page.getByTestId('horizon-state')).toHaveText('Below the horizon');
  await closeCard(page);
  await openSettings(page);
  await page.getByRole('switch', { name: 'Include atmospheric refraction' }).check();
  await closeCard(page);
  await openInfo(page);
  await expect(page.getByTestId('altitude')).toHaveText('+0.4°');
  await expect(page.getByTestId('horizon-state')).toHaveText('Above the horizon');
  await expect(page).toHaveURL(/refr=1/);
});

test('says when the Moon stays up all day (Tromsø, January 2027)', async ({ page }) => {
  await page.goto('/?lat=69.6492&lon=18.9553&elev=10&t=2027-01-20T12:00:00Z&refr=1');
  await showMore(page);
  await expect(page.getByTestId('all-day')).toHaveText('Up all day');
});
