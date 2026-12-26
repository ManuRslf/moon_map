import type { Page } from '@playwright/test';
import {
  boxOf,
  credits,
  expect,
  isChromium,
  mapRegion,
  moonCard,
  openPill,
  PARIS,
  pill,
  placeName,
  test,
} from './support';

const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;
const PARIS_FOUND = 'Paris, Île-de-France Region, France';
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' });
const marker = (page: Page) => mapRegion(page).getByRole('img', { name: 'Observer' });
const params = (page: Page) => new URL(page.url()).searchParams;

async function findParis(page: Page) {
  const panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await expect(placeName(page)).toHaveText(PARIS_FOUND);
}

/** Undo and the marker of the place, once both are where they stay. */
async function undoAndMarker(page: Page) {
  await expect(undo(page)).toBeVisible();
  const [button, ring] = await Promise.all([boxOf(undo(page)), boxOf(marker(page))]);
  return { button, ring };
}

type Box = Awaited<ReturnType<typeof boxOf>>;
/** Free space between two boxes, px; negative where they overlap. */
const gapBetween = (a: Box, b: Box) =>
  Math.max(a.x - b.x - b.width, b.x - a.x - a.width, a.y - b.y - b.height, b.y - a.y - a.height);

/** Clicks the map away from the place, clear of the cards. */
async function clickMap(page: Page) {
  const canvas = mapRegion(page).locator('canvas');
  const box = await boxOf(canvas);
  await canvas.click({ position: { x: box.width / 2 + 150, y: box.height / 2 + 60 } });
  await expect(placeName(page)).toHaveText(/^\d+\.\d+° N, /);
}

test('a first visit asks for a place, and the address names none', async ({ page }) => {
  await page.goto('/');
  await expect(placeName(page)).toHaveText('Pick a place');
  await expect(page).toHaveURL(/t=/);
  expect(params(page).has('lat')).toBe(false);
  await pill(page, 'Place').click();
  await expect(page.getByRole('searchbox', { name: 'Find a place' })).toBeFocused();
});

for (const width of [360, 1024, 1280]) {
  test(`the invitation is whole on a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const name = placeName(page);
    await expect(name).toHaveText('Pick a place');
    const [whole, room] = await Promise.all([boxOf(name), boxOf(name.locator('..'))]);
    expect(whole.width).toBeLessThanOrEqual(room.width);
  });
}

test('the next visit starts at the last place chosen', async ({ page }) => {
  await page.goto('/');
  await findParis(page);
  await page.goto('/');
  await expect(placeName(page)).toHaveText(PARIS_FOUND);
  await expect(page).toHaveURL(/lat=48\.85341/);
  await expect(page).toHaveURL(/elev=36/);
});

test('opening someone’s link does not replace your place', async ({ page, allowConsoleError }) => {
  // Safari's engine complains when a page is left while the map is still starting.
  if (!isChromium(page)) allowConsoleError('Worker failed to load');
  await page.goto('/');
  await findParis(page);
  await page.goto('/?lat=45.19&lon=5.72&elev=212&place=Grenoble');
  await expect(placeName(page)).toHaveText('Grenoble');
  await expect(marker(page)).toBeVisible();
  await page.goto('/');
  await expect(placeName(page)).toHaveText(PARIS_FOUND);
});

test('a stray click on the map can be undone, and is then forgotten', async ({ page }) => {
  await page.goto('/');
  await findParis(page);
  await page.keyboard.press('Escape');
  await expect(undo(page)).toHaveCount(0);
  await clickMap(page);
  await expect(page.getByRole('status').filter({ hasText: 'Place moved' })).toBeAttached();
  await undo(page).click();
  await expect(placeName(page)).toHaveText(PARIS_FOUND);
  await expect(page).toHaveURL(/lat=48\.85341.*elev=36/);
  await expect(undo(page)).toHaveCount(0);
  await expect(mapRegion(page).locator('canvas')).toBeFocused();
  await page.goto('/');
  await expect(placeName(page)).toHaveText(PARIS_FOUND);
});

test('undoing the first place chosen asks for one again', async ({ page }) => {
  await page.goto('/');
  await expect(marker(page)).toBeVisible();
  await clickMap(page);
  await undo(page).click();
  await expect(placeName(page)).toHaveText('Pick a place');
  await page.goto('/');
  await expect(placeName(page)).toHaveText('Pick a place');
});

test('the offer to undo goes away by itself; the place stays moved', async ({ page }) => {
  await page.goto(EVENING);
  await expect(marker(page)).toBeVisible();
  await clickMap(page);
  await expect(undo(page)).toBeVisible();
  await page.mouse.move(700, 700);
  await expect(undo(page)).toHaveCount(0, { timeout: 12_000 });
  await expect(placeName(page)).toHaveText(/^48\./);
});

test('Undo keeps clear of the card', async ({ page }) => {
  await page.goto(EVENING);
  await expect(marker(page)).toBeVisible();
  const card = await boxOf(moonCard(page));
  await page.mouse.click(card.x + card.width + 14, 450);
  const { button } = await undoAndMarker(page);
  expect(button.x).toBeGreaterThanOrEqual(card.x + card.width);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // In winter the Moon rises and sets in the north, in summer in the south.
  for (const [season, t] of [
    ['winter', '2026-12-25T22:30:00Z'],
    ['summer', '2026-06-29T23:30:00Z'],
  ] as const) {
    test(`Undo is right by the place, clear of the Moon and its lines, in ${season}`, async ({
      page,
    }) => {
      await page.goto(`/?lat=43.7&lon=7.27&elev=10&place=Nice&t=${t}`);
      await expect(marker(page)).toBeVisible();
      await page.touchscreen.tap(140, 560);
      const { button, ring } = await undoAndMarker(page);
      expect(button.width).toBeGreaterThanOrEqual(44);
      expect(button.height).toBeGreaterThanOrEqual(32);
      expect(button.x + button.width / 2).toBeCloseTo(ring.x + ring.width / 2, 0);
      const map = mapRegion(page);
      for (const thing of [
        marker(page),
        map.getByText(/^Moonrise /),
        map.getByText(/^Moonset /),
        map.getByRole('img', { name: /^Moon: / }),
      ]) {
        expect(gapBetween(button, await boxOf(thing))).toBeGreaterThan(0);
      }
      expect(gapBetween(button, ring)).toBeLessThan(12);
      await undo(page).tap();
      await expect(placeName(page)).toHaveText('Nice');
      await expect(undo(page)).toHaveCount(0);
    });
  }

  test('Undo stays on the screen, clear of the credits', async ({ page }) => {
    await page.goto(EVENING);
    await expect(marker(page)).toBeVisible();
    const bottom = await boxOf(credits(page));
    await page.touchscreen.tap(12, bottom.y - 20);
    const { button, ring } = await undoAndMarker(page);
    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.y + button.height).toBeLessThanOrEqual(ring.y);
  });

  test('Undo stays on the screen, clear of the pills', async ({ page }) => {
    await page.goto(`/?${PARIS}&t=2026-06-29T23:30:00Z`);
    await expect(marker(page)).toBeVisible();
    const pills = await boxOf(pill(page, 'Place'));
    await page.touchscreen.tap(12, pills.y + pills.height + 24);
    const { button, ring } = await undoAndMarker(page);
    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.y).toBeGreaterThanOrEqual(ring.y + ring.height);
  });
});
