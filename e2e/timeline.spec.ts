import type { Page } from '@playwright/test';
import {
  closeCard,
  expect,
  isChromium,
  openDrawer,
  openInfo,
  PARIS,
  showMore,
  tape,
  test,
  timeSlider,
} from './support';

const SATURDAY = `/?${PARIS}&t=2026-03-28T12:00:00Z&refr=1`;

/**
 * Real key presses, sent straight to the browser: Playwright's own are recorded one by one in the
 * trace, with the whole page each time, which takes longer than the steps themselves.
 */
async function pressRight(page: Page, times: number) {
  if (!isChromium(page)) {
    for (let i = 0; i < times; i += 1) await page.keyboard.press('ArrowRight');
    return;
  }
  const browser = await page.context().newCDPSession(page);
  const key = { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 };
  for (let i = 0; i < times; i += 1) {
    await browser.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }
  await browser.detach();
}

test('the slider scrubs the time in the place zone and keeps focus', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning') warnings.push(msg.text());
  });
  await page.goto(SATURDAY);
  await openInfo(page);
  const time = timeSlider(page);
  await expect(time).toHaveAttribute('aria-valuetext', /13:00 local time\. Moon .* horizon\./);
  await time.focus();
  await page.keyboard.press('End');
  await expect(page).toHaveURL(/t=2026-03-28T22%3A59%3A00Z/);
  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/t=2026-03-27T23%3A00%3A00Z/);

  // Every step renders the card again: the slider must stay the same, focused element.
  await pressRight(page, 210);
  await expect(time).toBeFocused();
  await expect(time).toHaveAttribute('aria-valuetext', /03:30 local time/);
  await expect(page.getByTestId('timeline-moment')).toHaveText(/03:30$/);
  await expect(page).toHaveURL(/t=2026-03-28T02%3A30%3A00Z/);
  expect(warnings.filter((w) => /throttl/i.test(w))).toEqual([]);
});

test('a closed card rests while the time moves, and is right when it opens again', async ({
  page,
}) => {
  await page.goto(SATURDAY);
  await showMore(page);
  const altitude = page.getByTestId('altitude');
  const before = (await altitude.textContent()) ?? '';
  await closeCard(page);
  await page.waitForTimeout(500);
  await tape(page, 'Time').focus();
  await page.keyboard.press('PageUp');
  await expect(page).toHaveURL(/t=2026-03-28T13%3A00%3A00Z/);
  await expect(altitude).toHaveText(before);
  await openInfo(page);
  await expect(altitude).toBeVisible();
  await expect(altitude).not.toHaveText(before);
});

test('the phone buzzes as the slider passes a moonrise or a moonset, and only then', async ({
  page,
}) => {
  await page.addInitScript(`
    window.buzzes = 0;
    // 15 ms: longer than those of the quarters and the hours.
    Object.defineProperty(navigator, 'vibrate', { value: (ms) => { if (ms === 15) window.buzzes += 1; return true; } });
  `);
  const buzzes = () => page.evaluate<number>('window.buzzes');
  await page.goto(SATURDAY);
  await openInfo(page);
  const time = timeSlider(page);
  await time.focus();
  // That day the Moon sets at 04:55 and rises at 13:59, local time.
  await page.keyboard.press('Home');
  await expect(time).toHaveAttribute('aria-valuetext', /00:00 local time/);
  const start = await buzzes();
  await pressRight(page, 290); // 04:50
  await expect(time).toHaveAttribute('aria-valuetext', /04:50 local time/);
  expect(await buzzes()).toBe(start);
  await pressRight(page, 10); // 05:00
  await expect(time).toHaveAttribute('aria-valuetext', /05:00 local time/);
  await expect.poll(buzzes).toBe(start + 1);
  // A jump is not a slide.
  await page.getByRole('button', { name: 'Next day' }).click();
  await page.waitForTimeout(200);
  expect(await buzzes()).toBe(start + 1);
});

test('the spring-forward day is 23 hours long on the slider and the chart', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-03-29T12:00:00Z&refr=1`);
  const card = await showMore(page);
  const time = timeSlider(page);
  await expect(time).toHaveAttribute('max', '1380'); // 23 hours of minutes
  await time.focus();
  await page.keyboard.press('End');
  await expect(time).toHaveAttribute('aria-valuetext', /23:59 local time/);
  await expect(page).toHaveURL(/t=2026-03-29T21%3A59%3A00Z/);
  await card.getByText('6 h', { exact: true }).click();
  await card.getByRole('button', { name: 'Previous 6 hours' }).click(); // 12:00–18:00
  await card.getByRole('button', { name: 'Previous 6 hours' }).click(); // 06:00–12:00
  await card.getByRole('button', { name: 'Previous 6 hours' }).click(); // 00:00–06:00, 5 hours
  await expect(time).toHaveAttribute('max', '300');
  const labels = await page.getByTestId('altitude-chart').locator('text').allTextContents();
  expect(labels).toContain('03:00');
  expect(labels).not.toContain('02:00');
});

test('the week view steps a week at a time, keeping the local time', async ({ page }) => {
  await page.goto(SATURDAY);
  const card = await showMore(page);
  await card.getByText('Week', { exact: true }).click();
  const moment = page.getByTestId('timeline-moment');
  await expect(moment).toHaveText(/^Sat 28 Mar.*, 13:00$/);
  await expect(page.getByTestId('altitude-chart')).toContainText('Mon 23');
  await card.getByRole('button', { name: 'Next week' }).click();
  // Saturday 13:00 CET → Saturday 13:00 CEST, a week (minus the skipped hour) later.
  await expect(page).toHaveURL(/t=2026-04-04T11%3A00%3A00Z/);
  await expect(moment).toHaveText(/^Sat 4 Apr.*, 13:00$/);
  await expect(page.getByTestId('altitude-chart')).toContainText('Mon 30');
  await card.getByRole('button', { name: 'Previous week' }).click();
  await expect(page).toHaveURL(/t=2026-03-28T12%3A00%3A00Z/);
});

test('clicking the chart sets the time, and the table lists the day', async ({ page }) => {
  await page.goto(SATURDAY);
  const card = await showMore(page);
  const chart = page.getByTestId('altitude-chart');
  await chart.scrollIntoViewIfNeeded();
  const chartBox = await chart.boundingBox();
  const noon = await chart.locator('text', { hasText: '12:00' }).boundingBox();
  if (!chartBox || !noon) throw new Error('chart not laid out');
  // Straight above the 12:00 axis label.
  await chart.click({ position: { x: noon.x + noon.width / 2 - chartBox.x, y: 40 } });
  await expect(timeSlider(page)).toHaveAttribute('aria-valuetext', /12:00 local time/);
  await expect(page).toHaveURL(/t=2026-03-28T11%3A00%3A00Z/);
  // The plot's right edge is the window's end: a click there stays on the same day.
  await chart.click({ position: { x: chartBox.width - 4, y: 40 } });
  await expect(timeSlider(page)).toHaveAttribute('aria-valuetext', /Saturday 28 March 2026, 23:59/);

  await card.getByText('Show as a table').click();
  const rows = card.getByRole('table').first().getByRole('row');
  await expect(rows).toHaveCount(25); // header + 24 hours
  await expect(rows.nth(1).getByRole('rowheader')).toHaveText('00:00');
});

test('the sky dial draws the Moon path for the day', async ({ page }) => {
  await page.goto(SATURDAY);
  await showMore(page);
  const points = await page.getByTestId('sky-path').getAttribute('points');
  expect(points?.trim().split(/\s+/).length ?? 0).toBeGreaterThanOrEqual(10);
});

test('the time picked on the map is the one in the details', async ({ page }) => {
  await page.goto(SATURDAY);
  await page.getByLabel('Pick a time').fill('21:30');
  await showMore(page);
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('local-time')).toHaveText('21:30, Sat 28 Mar 2026');
});
