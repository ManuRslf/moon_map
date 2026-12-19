import type { Page } from '@playwright/test';
import { boxOf, centreOf, expect, PARIS, pill, test } from './support';

const START = '2026-12-23T20:00:00Z';
const EVENING = `/?${PARIS}&t=${START}`;
const toggle = (page: Page) => page.getByRole('button', { name: 'Move the Moon' });
const handle = (page: Page) => page.getByRole('slider', { name: 'Moon’s direction' });
const observer = (page: Page) => page.getByRole('img', { name: 'Observer' });
const hoursMoved = (page: Page) =>
  (Date.parse(new URL(page.url()).searchParams.get('t') ?? '') - Date.parse(START)) / 3_600_000;

/** Points on the circle around the observer, from the Moon a quarter turn clockwise. */
async function quarterTurn(page: Page) {
  const centre = await centreOf(observer(page));
  const moon = await centreOf(handle(page));
  const dx = moon.x - centre.x;
  const dy = moon.y - centre.y;
  return Array.from({ length: 10 }, (_, k) => {
    const turn = ((k / 9) * Math.PI) / 2;
    return {
      x: centre.x + dx * Math.cos(turn) - dy * Math.sin(turn),
      y: centre.y + dx * Math.sin(turn) + dy * Math.cos(turn),
    };
  });
}

test('dragging the Moon round the place moves time on, and nothing else', async ({ page }) => {
  await page.goto(EVENING);
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Drag the Moon to change the time')).toBeVisible();
  // Let the map settle on the place first.
  await page.waitForTimeout(600);
  const before = await centreOf(observer(page));
  const [first, ...rest] = await quarterTurn(page);
  if (!first) throw new Error('no path');
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(point.x, point.y, { steps: 3 });
  // Under the pointer while held, not left behind.
  const last = rest.at(-1);
  const held = await centreOf(handle(page));
  expect(Math.hypot(held.x - (last?.x ?? 0), held.y - (last?.y ?? 0))).toBeLessThan(12);
  await page.mouse.up();

  await expect.poll(() => hoursMoved(page)).toBeGreaterThan(2);
  expect(hoursMoved(page)).toBeLessThan(13);
  await expect(pill(page, 'Time')).not.toContainText('21:00');
  await expect(pill(page, 'Place')).toContainText('Paris');
  const after = await centreOf(observer(page));
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1);
  await expect(page.getByText('Drag the Moon to change the time')).toHaveCount(0);
});

test('dropped where the Moon cannot be, it goes back to where it is', async ({ page }) => {
  // In Singapore that week the Moon never stands in the south.
  await page.goto(
    `/?lat=1.3521&lon=103.8198&elev=15&place=Singapore&t=${START.replace('20:', '14:')}`,
  );
  await toggle(page).click();
  await page.waitForTimeout(600);
  const centre = await centreOf(observer(page));
  const home = await centreOf(handle(page));
  const offHome = async () => {
    const moon = await centreOf(handle(page));
    return Math.hypot(moon.x - home.x, moon.y - home.y);
  };
  // In the south, then on the place itself, where no direction can be read.
  for (const drop of [{ x: centre.x + 60, y: centre.y + 120 }, centre]) {
    await page.mouse.move(home.x, home.y);
    await page.mouse.down();
    await page.mouse.move(drop.x, drop.y, { steps: 1 });
    await page.mouse.up();
    await expect.poll(offHome).toBeLessThan(2);
  }
});

test('the keyboard steps 10 minutes; Escape ends it and goes back to the button', async ({
  page,
}) => {
  await page.goto(EVENING);
  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(handle(page)).toBeFocused();
  await expect(handle(page)).toHaveAttribute('aria-valuetext', /Wed 23 Dec 2026, 21:00.*east/);
  const before = await centreOf(observer(page));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => hoursMoved(page)).toBeCloseTo(1 / 3, 5);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => hoursMoved(page)).toBeCloseTo(1 / 6, 5);
  await page.keyboard.press('PageUp');
  await expect.poll(() => hoursMoved(page)).toBeCloseTo(7 / 6, 5);
  // The arrow keys didn't pan the map.
  const after = await centreOf(observer(page));
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1);

  await page.keyboard.press('Escape');
  await expect(handle(page)).toHaveCount(0);
  await expect(toggle(page)).toBeFocused();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
});

test('a place out of view comes back, with the Moon beside it', async ({ page }) => {
  await page.goto(EVENING);
  await expect(observer(page)).toBeVisible();
  await page.mouse.move(700, 500);
  await page.mouse.down();
  await page.mouse.move(700, 100, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(700, 500);
  await page.mouse.down();
  await page.mouse.move(700, 100, { steps: 5 });
  await page.mouse.up();
  await expect(observer(page)).not.toBeInViewport();
  await toggle(page).click();
  await expect(observer(page)).toBeInViewport();
  await expect(handle(page)).toBeInViewport({ ratio: 1 });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a finger moves it too, clear of the credits and the card', async ({ page }) => {
    await page.goto(EVENING);
    await toggle(page).tap();
    await page.waitForTimeout(600);
    const size = await boxOf(handle(page));
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
    // Its label stays on the screen, clear of the buttons on the right.
    const label = await boxOf(page.getByText('Drag the Moon to change the time').locator('..'));
    const zoom = await boxOf(page.getByRole('button', { name: 'Zoom out' }));
    expect(label.x).toBeGreaterThanOrEqual(0);
    expect(label.x + label.width).toBeLessThanOrEqual(zoom.x);
    const before = await centreOf(observer(page));
    const path = await quarterTurn(page);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: typeof path) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    for (const [k, point] of path.entries()) await touch(k ? 'touchMove' : 'touchStart', [point]);
    await touch('touchEnd', []);
    await expect.poll(() => hoursMoved(page)).toBeGreaterThan(2);
    const after = await centreOf(observer(page));
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1);
  });
});
