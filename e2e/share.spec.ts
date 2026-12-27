import type { Page } from '@playwright/test';
import { expect, isChromium, moonCard, openInfo, PARIS, test } from './support';

const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/** Lets the test read what was copied. Safari's engine copies but never lets a page read it back. */
async function watchClipboard(page: Page): Promise<() => Promise<URL>> {
  if (isChromium(page)) {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    return async () => new URL(await page.evaluate<string>('navigator.clipboard.readText()'));
  }
  await page.addInitScript(`(() => {
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text) => write(text).then(() => void (window.copied = text));
  })()`);
  return async () => new URL(await page.evaluate<string>('window.copied'));
}

test('Share copies a link to this place and moment', async ({ page }) => {
  const copiedLink = await watchClipboard(page);
  await page.goto(EVENING);
  await (await openInfo(page)).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Link copied');
  const copied = await copiedLink();
  expect(copied.origin).toBe(new URL(page.url()).origin);
  expect(copied.searchParams.get('place')).toBe('Paris');
  expect(copied.searchParams.get('lat')).toBe('48.85660');
  expect(copied.searchParams.get('t')).toBe('2026-12-23T20:00:00Z');
  await expect(moonCard(page).getByRole('status')).toHaveText('', { timeout: 6_000 });
});

test('before a place is chosen, the link still says which place is shown', async ({ page }) => {
  const copiedLink = await watchClipboard(page);
  await page.goto('/');
  await (await openInfo(page)).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Link copied');
  const copied = await copiedLink();
  expect(copied.searchParams.get('lat')).toBe('51.47790');
});

test('when the browser refuses to copy, it says so', async ({ page }) => {
  await page.addInitScript(
    `Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } });`,
  );
  await page.goto(EVENING);
  await (await openInfo(page)).getByRole('button', { name: 'Share' }).click();
  await expect(moonCard(page).getByRole('status')).toHaveText('Couldn’t copy the link');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('Share opens the phone’s own share sheet', async ({ page }) => {
    await page.addInitScript(
      `Object.defineProperty(navigator, 'share', { value: async (data) => { window.shared = data; } });`,
    );
    await page.goto(EVENING);
    const card = await openInfo(page);
    await card.getByRole('button', { name: 'Share' }).tap();
    const url = await page.evaluate<string>('window.shared.url');
    expect(new URL(url).searchParams.get('place')).toBe('Paris');
    await expect(card.getByRole('status')).toHaveText('');
  });
});
