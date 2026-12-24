import { expect, moonCard, openMoonInfo, PARIS, test } from './support';

const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

test('Share copies a link to this place and moment', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(EVENING);
  await moonCard(page).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Link copied');
  const copied = new URL(await page.evaluate<string>('navigator.clipboard.readText()'));
  expect(copied.origin).toBe(new URL(page.url()).origin);
  expect(copied.searchParams.get('place')).toBe('Paris');
  expect(copied.searchParams.get('lat')).toBe('48.85660');
  expect(copied.searchParams.get('t')).toBe('2026-12-23T20:00:00Z');
  await expect(moonCard(page).getByRole('status')).toHaveText('', { timeout: 6_000 });
});

test('before a place is chosen, the link still says which place is shown', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await moonCard(page).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Link copied');
  const copied = new URL(await page.evaluate<string>('navigator.clipboard.readText()'));
  expect(copied.searchParams.get('lat')).toBe('51.47790');
});

test('when the browser refuses to copy, it says so', async ({ page }) => {
  await page.addInitScript(
    `Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } });`,
  );
  await page.goto(EVENING);
  await moonCard(page).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Couldn’t copy the link');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('Share opens the phone’s own share sheet', async ({ page }) => {
    await page.addInitScript(
      `Object.defineProperty(navigator, 'share', { value: async (data) => { window.shared = data; } });`,
    );
    await page.goto(EVENING);
    const card = await openMoonInfo(page);
    await card.getByRole('button', { name: 'Share' }).tap();
    const url = await page.evaluate<string>('window.shared.url');
    expect(new URL(url).searchParams.get('place')).toBe('Paris');
    await expect(card.getByRole('status')).toHaveText('');
  });
});
