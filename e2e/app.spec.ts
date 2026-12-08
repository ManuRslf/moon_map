import { expect, test } from './support';

test('replaces unusable link parameters and says so', async ({ page }) => {
  await page.goto('/?lat=999&lon=2&t=garbage');
  await expect(page.getByRole('status')).toContainText(
    'Some link parameters were not usable and were replaced by defaults: lat, t.',
  );
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Greenwich');
});
