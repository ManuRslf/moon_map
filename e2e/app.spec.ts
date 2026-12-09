import { boxOf, expect, placeName, test } from './support';

test('replaces unusable link parameters and says so', async ({ page }) => {
  await page.goto('/?lat=999&lon=2&t=garbage');
  await expect(page.getByRole('status')).toContainText(
    'Some link parameters were not usable and were replaced by defaults: lat, t.',
  );
  await expect(placeName(page)).toContainText('Greenwich');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a notice stays clear of the settings gear, and a long place name wraps', async ({
    page,
  }) => {
    // Bad latitude: the notice, and the default place (Royal Observatory Greenwich, London…).
    await page.goto('/?lat=999&lon=2');
    const notice = page.getByRole('status').filter({ hasText: 'not usable' });
    const gear = page.getByRole('button', { name: 'Settings', exact: true });
    const [n, g] = await Promise.all([boxOf(notice), boxOf(gear)]);
    expect(n.x + n.width).toBeLessThanOrEqual(g.x);
    await notice.getByRole('button', { name: 'Dismiss' }).tap();
    await expect(notice).toHaveCount(0);

    // The Moon panel's title wraps: the page never scrolls sideways.
    await expect(placeName(page)).toContainText('Greenwich');
    // (e2e has no DOM types: the element's two widths are typed by hand.)
    const sideways = await page
      .locator('html')
      .evaluate(
        (el: { scrollWidth: number; clientWidth: number }) => el.scrollWidth - el.clientWidth,
      );
    expect(sideways).toBe(0);
  });
});
