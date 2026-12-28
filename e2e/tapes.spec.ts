import type { Page } from '@playwright/test';
import {
  centreOf,
  credits,
  drawFinger,
  expect,
  isChromium,
  line,
  mapRegion,
  moonCard,
  moreInfo,
  openInfo,
  PARIS,
  settled,
  tape,
  test,
} from './support';

const SATURDAY = `/?${PARIS}&t=2026-03-28T12:00:00Z&refr=1`;
/** A day and an hour on the tapes, px (timeTapes.ts). */
const DAY_PX = 46;
const HOUR_PX = 38;

const shown = (page: Page) => Date.parse(new URL(page.url()).searchParams.get('t') ?? '');
const now = (page: Page) =>
  page.getByRole('group', { name: 'Date and time' }).getByRole('button', { name: 'Now' });

/** Pulls with the mouse, slowly enough for no swing to be left at the end. */
async function pull(page: Page, name: 'Date' | 'Time', by: number) {
  // Beside the words in the middle.
  const { x, y } = await centreOf(tape(page, name));
  const from = x + 70;
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move(from + by, y, { steps: 10 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

test('on arrival only the map, with the date and the time on it: no card, no graph', async ({
  page,
}) => {
  await page.goto(SATURDAY);
  await expect(tape(page, 'Date')).toHaveAttribute('aria-valuetext', /28 March 2026/);
  await expect(tape(page, 'Time')).toHaveAttribute('aria-valuetext', '13:00');
  await expect(moonCard(page)).toBeHidden();
  await expect(page.getByTestId('altitude-chart')).toBeHidden();
  await expect(moreInfo(page)).toBeVisible();
});

test('pulling the days or the hours moves the time, in whole days and five minutes', async ({
  page,
}) => {
  await page.goto(SATURDAY);
  await pull(page, 'Date', -3 * DAY_PX);
  // Three days on, at the same local time, across the change to summer time.
  await expect(page).toHaveURL(/t=2026-03-31T11%3A00%3A00Z/);
  await pull(page, 'Date', 3 * DAY_PX);
  await expect(page).toHaveURL(/t=2026-03-28T12%3A00%3A00Z/);

  await pull(page, 'Time', -2.5 * HOUR_PX);
  await expect.poll(() => shown(page)).toBe(Date.parse('2026-03-28T14:30:00Z'));
});

test('a tap on a day or an hour goes there', async ({ page }) => {
  await page.goto(SATURDAY);
  const day = tape(page, 'Date').getByText('30', { exact: true });
  const at = await centreOf(day);
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(/t=2026-03-30T11%3A00%3A00Z/);
  const hour = await centreOf(tape(page, 'Time').getByText('16', { exact: true }));
  await page.mouse.click(hour.x, hour.y);
  await expect(page).toHaveURL(/t=2026-03-30T14%3A00%3A00Z/);
});

test('the keyboard steps a day, a week, five minutes and an hour', async ({ page }) => {
  await page.goto(SATURDAY);
  await tape(page, 'Date').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/t=2026-03-27T12%3A00%3A00Z/);
  await page.keyboard.press('PageUp');
  await expect(page).toHaveURL(/t=2026-04-03T11%3A00%3A00Z/);
  await tape(page, 'Time').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/t=2026-04-03T11%3A05%3A00Z/);
  await page.keyboard.press('PageDown');
  await expect(page).toHaveURL(/t=2026-04-03T10%3A05%3A00Z/);
});

test('an exact date and time are picked in the place zone, and a DST gap is said', async ({
  page,
}) => {
  await page.goto(SATURDAY);
  await page.getByLabel('Pick a date').fill('2026-03-29');
  await page.getByLabel('Pick a time').fill('02:30');
  await expect(page.getByText('The clocks skip 02:30 that day')).toBeVisible();
  await expect(page).toHaveURL(/t=2026-03-29T01%3A30%3A00Z/);
  await page.getByLabel('Pick a time').fill('21:30');
  await expect(page).toHaveURL(/t=2026-03-29T19%3A30%3A00Z/);
  await expect(page.getByText('The clocks skip 02:30 that day')).toHaveCount(0);

  await page.getByLabel('Pick a date').fill('2026-10-25');
  await page.getByLabel('Pick a time').fill('02:30');
  await expect(page.getByText('02:30 comes twice that day, this is the first')).toBeVisible();
  await expect(page).toHaveURL(/t=2026-10-25T00%3A30%3A00Z/);
});

test('Now is offered away from now, and brings the time back', async ({ page }) => {
  await page.goto(`/?${PARIS}`);
  await expect(tape(page, 'Time')).toBeVisible();
  await expect(now(page)).toBeHidden();
  await page.goto(SATURDAY);
  await now(page).click();
  await expect.poll(() => Math.abs(Date.now() - shown(page))).toBeLessThan(120_000);
  await expect(now(page)).toBeHidden();
});

test('the tapes leave for More info, which has its own slider, and come back', async ({ page }) => {
  await page.goto(SATURDAY);
  await openInfo(page);
  await expect(tape(page, 'Date')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(tape(page, 'Date')).toBeVisible();
});

for (const [name, width, height] of [
  ['a phone', 390, 844],
  ['a small phone', 320, 568],
  ['a phone on its side', 844, 390],
  ['a small phone on its side', 568, 320],
  ['a tablet', 820, 1180],
] as const) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('the date and the time are clear of everything else at the bottom', async ({ page }) => {
      await page.goto(SATURDAY);
      // On arrival they slide up into place.
      const boxes = await Promise.all(
        [tape(page, 'Date'), tape(page, 'Time')].map((one) => settled(one)),
      );
      const others = await Promise.all(
        [
          moreInfo(page),
          credits(page),
          mapRegion(page).getByRole('button', { name: 'Zoom out' }),
        ].map((one) => settled(one)),
      );
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        for (const other of others) {
          const apart =
            box.x + box.width <= other.x ||
            other.x + other.width <= box.x ||
            box.y + box.height <= other.y ||
            other.y + other.height <= box.y;
          expect(apart).toBe(true);
        }
      }
      await expect(now(page)).toBeInViewport({ ratio: 1 });
    });
  });
}

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a flick runs on and stops on a whole day', async ({ page }) => {
    test.skip(!isChromium(page), 'only a real finger drags; the mouse does it above');
    await page.goto(SATURDAY);
    // The map is there: a page still loading gets the finger's steps too late for a flick.
    await expect(mapRegion(page).getByText(/^Moonrise /)).toBeVisible();
    const { x, y } = await centreOf(tape(page, 'Date'));
    await drawFinger(page, line({ x: x + 80, y }, { x: x - 20, y }, 6), { stepMs: 12 });
    // Further than the finger went (two days), and at the same local time.
    await expect.poll(() => shown(page)).toBeGreaterThan(Date.parse('2026-03-31T00:00:00Z'));
    await expect.poll(() => new URL(page.url()).searchParams.get('t')).toMatch(/T11:00:00Z$/);
    const place = new URL(page.url()).searchParams.get('place');
    expect(place).toBe('Paris');
  });
});

test('the date under the mark covers no other day’s number, with its year too', async ({
  page,
}) => {
  for (const day of ['2026-12-23', '2031-09-24']) {
    await page.goto(`/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=${day}T20:00:00Z`);
    const days = tape(page, 'Date').locator('..');
    await expect(days).toContainText(day.startsWith('2031') ? 'Wed 24 Sept 2031' : 'Wed 23 Dec');
    const covered = () =>
      page.evaluate<string[]>(`(() => {
        const box = document.querySelector('[role="slider"][aria-label="Date"]').parentElement;
        const words = box.querySelector(':scope > span').getBoundingClientRect();
        return [...box.querySelectorAll('[role="slider"] span')]
          .filter((e) => /^\\d+$/.test(e.textContent) && !e.childElementCount)
          .filter((e) => getComputedStyle(e).opacity > 0.05)
          .filter((e) => {
            const { left, right } = e.getBoundingClientRect();
            return left < words.right - 4 && right > words.left + 4;
          })
          .map((e) => e.textContent);
      })()`);
    await expect.poll(covered, day).toEqual([]);
  }
});
