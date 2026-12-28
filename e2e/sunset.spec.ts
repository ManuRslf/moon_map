import type { Page } from '@playwright/test';
import {
  centreOf,
  expect,
  openDrawer,
  openPlace,
  openSettings,
  PARIS,
  tape,
  test,
} from './support';

const DAY_PX = 46;
/** Paris, three in the afternoon there; the almanac has the sunset at 17:00 that day. */
const WINTER = `/?${PARIS}&t=2026-12-28T14:00:00Z&refr=1`;
/** Between night and day all winter. */
const TROMSO = '/?lat=69.6492&lon=18.9553&elev=10&place=Troms%C3%B8&t=2026-12-21T11:00:00Z';

const lock = (page: Page) =>
  page
    .getByRole('group', { name: 'Date and time' })
    .getByRole('button', { name: 'Sunset', exact: true });
const shown = (page: Page) => Date.parse(new URL(page.url()).searchParams.get('t') ?? '');
const minutesFrom = (page: Page, time: string) => Math.abs(shown(page) - Date.parse(time)) / 60_000;

/** Pulls the tape under its words, slowly at the end. */
async function pull(page: Page, name: 'Date' | 'Time', by: number) {
  const { x, y } = await centreOf(tape(page, name));
  await page.mouse.move(x + 70, y);
  await page.mouse.down();
  await page.mouse.move(x + 70 + by, y, { steps: 10 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(700);
}

for (const [name, width, height] of [
  ['a phone', 390, 844],
  ['a laptop', 1280, 800],
] as const) {
  test(`on ${name} the time stays at the sunset while the days are slid`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(WINTER);
    await lock(page).click();
    await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(tape(page, 'Time')).toHaveAttribute('aria-valuetext', /^1[67]:\d\d, Sunset$/);
    await expect.poll(() => minutesFrom(page, '2026-12-28T16:00:00Z')).toBeLessThanOrEqual(2);

    await pull(page, 'Date', -3 * DAY_PX);
    await expect(tape(page, 'Date')).toHaveAttribute('aria-valuetext', /31 December 2026/);
    // The almanac: 17:03.
    await expect.poll(() => minutesFrom(page, '2026-12-31T16:03:00Z')).toBeLessThanOrEqual(2);
    // Half a year on, by the field: 21:58 in summer time.
    await page.getByLabel('Pick a date').fill('2027-06-21');
    await expect.poll(() => minutesFrom(page, '2027-06-21T19:58:00Z')).toBeLessThanOrEqual(2);
    await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
  });
}

test('it can stay some minutes from the sunset, and a longer pull lets go', async ({ page }) => {
  await page.goto(WINTER);
  await lock(page).click();
  await page.waitForTimeout(600);
  await pull(page, 'Time', -12);
  const time = tape(page, 'Time');
  await expect(time).toHaveAttribute('aria-valuetext', /, \d+ min after sunset$/);
  const words = async () => ((await time.getAttribute('aria-valuetext')) ?? '').split(', ')[1];
  const kept = await words();
  await pull(page, 'Date', -2 * DAY_PX);
  await expect(tape(page, 'Date')).toHaveAttribute('aria-valuetext', /30 December 2026/);
  expect(await words()).toBe(kept);

  await pull(page, 'Time', -90);
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(time).toHaveAttribute('aria-valuetext', /^\d\d:\d[05]$/);
});

test('another place has its own sunset; the time set elsewhere lets go', async ({ page }) => {
  await page.goto(WINTER);
  await lock(page).click();
  await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await page.getByLabel('Latitude').fill('43.7');
  await page.getByLabel('Longitude').fill('7.262');
  await page.getByLabel('Longitude').press('Enter');
  // Nice: 17:01.
  await expect.poll(() => minutesFrom(page, '2026-12-28T16:01:00Z')).toBeLessThanOrEqual(2);
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Now', exact: true }).click();
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'false');
});

test('a day without a sunset says so', async ({ page }) => {
  await page.goto(TROMSO);
  await expect(page.getByRole('button', { name: 'No sunset' })).toBeDisabled();
});

test.describe('what is heard and felt', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a tick and a vibration as the days pass, each until it is switched off', async ({
    page,
  }) => {
    await page.addInitScript(`
      window.felt = 0;
      window.heard = 0;
      Object.defineProperty(navigator, 'vibrate', { value: () => { window.felt += 1; return true; } });
      const Tone = window.OscillatorNode;
      window.OscillatorNode = class extends Tone { start(at) { window.heard += 1; super.start(at); } };
    `);
    const counts = () => page.evaluate<[number, number]>('[window.heard, window.felt]');
    await page.goto(WINTER);
    await pull(page, 'Date', -2 * DAY_PX);
    await pull(page, 'Date', -2 * DAY_PX);
    const [heard, felt] = await counts();
    expect(heard).toBeGreaterThan(0);
    expect(felt).toBeGreaterThan(0);

    const settings = await openSettings(page);
    await settings.getByLabel('Tick sound').uncheck();
    await settings.getByLabel('Vibration').uncheck();
    // Remembered for the next visit.
    await page.goto(WINTER);
    await pull(page, 'Date', -2 * DAY_PX);
    expect(await counts()).toEqual([0, 0]);
  });
});
