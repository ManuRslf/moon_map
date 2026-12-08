import { expect, PARIS, test } from './support';

test('local time input uses the place zone and flags a DST gap', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-03-28T12:00:00Z&refr=1`);
  await page.getByLabel('Date', { exact: true }).fill('2026-03-29');
  await page.getByLabel('Time', { exact: true }).fill('02:30');
  await expect(page.getByText(/02:30 doesn't exist on that day in Europe\/Paris/)).toBeVisible();
  await expect(page).toHaveURL(/t=2026-03-29T01%3A30%3A00Z/);
  await page.getByLabel('Time', { exact: true }).fill('21:30');
  await expect(page).toHaveURL(/t=2026-03-29T19%3A30%3A00Z/);
  await expect(page.getByText(/In UTC: 2026-03-29 19:30/)).toBeVisible();
});
