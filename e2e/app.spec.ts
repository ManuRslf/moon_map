import { boxOf, expect, pill, placeName, test } from './support';

test('replaces unusable link parameters and says so', async ({ page }) => {
  await page.goto('/?lat=999&lon=2&t=garbage');
  await expect(page.getByRole('status').filter({ hasText: 'not usable' })).toContainText(
    'Some link parameters were not usable and were replaced by defaults: lat, t.',
  );
  await expect(placeName(page)).toHaveText('Pick a place');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a notice stays clear of the settings gear', async ({ page }) => {
    await page.goto('/?lat=999&lon=2');
    const notice = page.getByRole('status').filter({ hasText: 'not usable' });
    const gear = page.getByRole('button', { name: 'Settings', exact: true });
    const [n, g] = await Promise.all([boxOf(notice), boxOf(gear)]);
    expect(n.x + n.width).toBeLessThanOrEqual(g.x);
    await notice.getByRole('button', { name: 'Dismiss' }).tap();
    await expect(notice).toHaveCount(0);
  });

  test('a long place name fits: the pills and the gear in a row, no sideways scroll', async ({
    page,
  }) => {
    const name = 'Saint-Germain-en-Laye, Île-de-France Region, France';
    await page.goto(`/?lat=48.8989&lon=2.0938&elev=80&place=${encodeURIComponent(name)}`);
    await expect(placeName(page)).toHaveText(name);
    const [place, time, gear] = await Promise.all([
      boxOf(pill(page, 'Place')),
      boxOf(pill(page, 'Time')),
      boxOf(page.getByRole('button', { name: 'Settings', exact: true })),
    ]);
    expect(place.x + place.width).toBeLessThanOrEqual(time.x);
    expect(time.x + time.width).toBeLessThanOrEqual(gear.x);
    // (e2e has no DOM types: the element's two widths are typed by hand.)
    const sideways = await page
      .locator('html')
      .evaluate(
        (el: { scrollWidth: number; clientWidth: number }) => el.scrollWidth - el.clientWidth,
      );
    expect(sideways).toBe(0);
  });
});
