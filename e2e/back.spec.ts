import {
  expect,
  mapRegion,
  moonCard,
  moreInfo,
  openPill,
  openSettings,
  PARIS,
  test,
} from './support';

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const PARIS_EVENING = `/?${PARIS}&t=2026-07-23T21:00:00Z`;
/** The page the app was opened from. */
const BEFORE = 'about:blank';

test.describe('on a phone', () => {
  test.use(phone);

  test('Back closes the panel, then the card, then leaves', async ({ page }) => {
    await page.goto(BEFORE);
    await page.goto(PARIS_EVENING);
    await moreInfo(page).tap();
    await expect(moonCard(page)).toBeVisible();
    const time = await openPill(page, 'Time');

    await page.goBack();
    await expect(time).toBeHidden();
    await expect(moonCard(page)).toBeVisible();

    await page.goBack();
    await expect(moonCard(page)).toBeHidden();
    await expect(moreInfo(page)).toBeFocused();
    await expect(page).toHaveURL(/place=Paris/);

    await page.goBack();
    await expect(page).toHaveURL(BEFORE);
  });

  test('Back closes Settings', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const menu = await openSettings(page);
    await page.goBack();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/place=Paris/);
  });

  test('closed by hand, nothing is left for Back to close, and the address stays right', async ({
    page,
  }) => {
    await page.goto(BEFORE);
    await page.goto(PARIS_EVENING);
    const time = await openPill(page, 'Time');
    await time.getByRole('button', { name: /^Next / }).tap();
    await expect(page).not.toHaveURL(/t=2026-07-23T21/);
    const moved = page.url();
    await time.getByRole('button', { name: 'Close' }).tap();
    await expect(time).toBeHidden();
    await page.waitForTimeout(300);
    expect(page.url()).toBe(moved);

    await page.goBack();
    await expect(page).toHaveURL(BEFORE);
  });

  test('from one panel to the other, then to Settings, is still one step back', async ({
    page,
  }) => {
    await page.goto(PARIS_EVENING);
    await openPill(page, 'Time');
    const place = await openPill(page, 'Place');
    const menu = await openSettings(page);
    await expect(place).toBeHidden();
    await page.waitForTimeout(300);
    await page.goBack();
    await expect(menu).toBeHidden();
    await expect(place).toBeHidden();
    await expect(mapRegion(page)).toBeVisible();
    await expect(page).toHaveURL(/place=Paris/);
  });

  test('after a reload with a card open, the first Back leaves', async ({ page }) => {
    await page.goto(BEFORE);
    await page.goto(PARIS_EVENING);
    await moreInfo(page).tap();
    await expect(moonCard(page)).toBeVisible();
    await page.reload();
    await expect(moreInfo(page)).toBeVisible();
    await page.waitForTimeout(400);
    await page.goBack();
    await expect(page).toHaveURL(BEFORE);
  });
});

test('with a mouse, Back leaves as everywhere else', async ({ page }) => {
  await page.goto(BEFORE);
  await page.goto(PARIS_EVENING);
  await openPill(page, 'Time');
  await page.goBack();
  await expect(page).toHaveURL(BEFORE);
});
