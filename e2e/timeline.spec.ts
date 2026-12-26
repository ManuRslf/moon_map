import type { Page } from '@playwright/test';
import { expect, isChromium, openDrawer, openPill, PARIS, showMore, test } from './support';

test('local time input uses the place zone and flags a DST gap', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-03-28T12:00:00Z&refr=1`);
  const panel = await openPill(page, 'Time');
  await panel.getByLabel('Date', { exact: true }).fill('2026-03-29');
  await panel.locator('input[name="time"]').fill('02:30');
  await expect(panel.getByText(/02:30 doesn't exist on that day in Europe\/Paris/)).toBeVisible();
  await expect(page).toHaveURL(/t=2026-03-29T01%3A30%3A00Z/);
  await panel.locator('input[name="time"]').fill('21:30');
  await expect(page).toHaveURL(/t=2026-03-29T19%3A30%3A00Z/);
  await page.keyboard.press('Escape');
  await showMore(page);
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('local-time')).toHaveText('21:30, Sun 29 Mar 2026');
});

const slider = (page: Page) => page.getByRole('slider', { name: 'Time on the timeline' });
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
  await showMore(page);
  await openPill(page, 'Time');
  const time = slider(page);
  await expect(time).toHaveAttribute('aria-valuetext', /13:00 local time\. Moon .* horizon\./);
  const altitude = page.getByTestId('altitude');
  const before = await altitude.textContent();

  await time.focus();
  await page.keyboard.press('End');
  await expect(page).toHaveURL(/t=2026-03-28T22%3A59%3A00Z/);
  // The card is hidden behind the panel and rests: only what is in view follows the slider.
  await expect(altitude).toHaveText(before ?? '');
  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/t=2026-03-27T23%3A00%3A00Z/);

  // Every step renders the panel again: the slider must stay the same, focused element.
  await pressRight(page, 210);
  await expect(time).toBeFocused();
  await expect(time).toHaveAttribute('aria-valuetext', /03:30 local time/);
  await expect(page).toHaveURL(/t=2026-03-28T02%3A30%3A00Z/);
  expect(warnings.filter((w) => /throttl/i.test(w))).toEqual([]);

  // Back in view, the card shows the time the slider was left at.
  await page.keyboard.press('Escape');
  await expect(altitude).toBeVisible();
  await expect(altitude).not.toHaveText(before ?? '');
});

test('the phone buzzes as the slider passes a moonrise or a moonset, and only then', async ({
  page,
}) => {
  await page.addInitScript(`
    window.buzzes = 0;
    Object.defineProperty(navigator, 'vibrate', { value: () => { window.buzzes += 1; return true; } });
  `);
  const buzzes = () => page.evaluate<number>('window.buzzes');
  await page.goto(SATURDAY);
  await openPill(page, 'Time');
  const time = slider(page);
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
  const panel = await openPill(page, 'Time');
  const time = slider(page);
  await expect(time).toHaveAttribute('max', '1380'); // 23 hours of minutes
  await time.focus();
  await page.keyboard.press('End');
  await expect(time).toHaveAttribute('aria-valuetext', /23:59 local time/);
  await expect(page).toHaveURL(/t=2026-03-29T21%3A59%3A00Z/);
  await panel.getByText('6 h', { exact: true }).click();
  await panel.getByRole('button', { name: 'Previous 6 hours' }).click(); // 12:00–18:00
  await panel.getByRole('button', { name: 'Previous 6 hours' }).click(); // 06:00–12:00
  await panel.getByRole('button', { name: 'Previous 6 hours' }).click(); // 00:00–06:00, 5 hours
  await expect(page.getByTestId('timeline-window')).toHaveText('Sun 29 Mar 2026, 00:00 to 06:00');
  const labels = await page.getByTestId('altitude-chart').locator('text').allTextContents();
  expect(labels).toContain('03:00');
  expect(labels).not.toContain('02:00');
});

test('the week view steps a week at a time, keeping the local time', async ({ page }) => {
  await page.goto(SATURDAY);
  const panel = await openPill(page, 'Time');
  await panel.getByText('Week', { exact: true }).click();
  const windowLabel = page.getByTestId('timeline-window');
  await expect(windowLabel).toHaveText('Mon 23 Mar 2026 to Sun 29 Mar 2026');
  await panel.getByRole('button', { name: 'Next week' }).click();
  // Saturday 13:00 CET → Saturday 13:00 CEST, a week (minus the skipped hour) later.
  await expect(page).toHaveURL(/t=2026-04-04T11%3A00%3A00Z/);
  await expect(windowLabel).toHaveText('Mon 30 Mar 2026 to Sun 5 Apr 2026');
  await panel.getByRole('button', { name: 'Previous week' }).click();
  await expect(page).toHaveURL(/t=2026-03-28T12%3A00%3A00Z/);
});

test('one Now button brings time back to now', async ({ page }) => {
  await page.goto(SATURDAY);
  const panel = await openPill(page, 'Time');
  await panel.getByRole('button', { name: 'Now', exact: true }).click();
  const shown = () => Date.parse(new URL(page.url()).searchParams.get('t') ?? '');
  await expect.poll(() => Math.abs(Date.now() - shown())).toBeLessThan(120_000);
});

test('clicking the chart sets the time, and the table lists the day', async ({ page }) => {
  await page.goto(SATURDAY);
  const panel = await openPill(page, 'Time');
  const chart = page.getByTestId('altitude-chart');
  await chart.scrollIntoViewIfNeeded();
  const chartBox = await chart.boundingBox();
  const noon = await chart.locator('text', { hasText: '12:00' }).boundingBox();
  if (!chartBox || !noon) throw new Error('chart not laid out');
  // Straight above the 12:00 axis label.
  await chart.click({ position: { x: noon.x + noon.width / 2 - chartBox.x, y: 40 } });
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /12:00 local time/);
  await expect(page).toHaveURL(/t=2026-03-28T11%3A00%3A00Z/);
  // The plot's right edge is the window's end: a click there stays on the same day.
  await chart.click({ position: { x: chartBox.width - 4, y: 40 } });
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /Saturday 28 March 2026, 23:59/);

  await panel.getByText('Show as a table').click();
  const rows = panel.getByRole('row');
  await expect(rows).toHaveCount(25); // header + 24 hours
  await expect(rows.nth(1).getByRole('rowheader')).toHaveText('00:00');
});

test('the sky dial draws the Moon path for the day', async ({ page }) => {
  await page.goto(SATURDAY);
  await showMore(page);
  const points = await page.getByTestId('sky-path').getAttribute('points');
  expect(points?.trim().split(/\s+/).length ?? 0).toBeGreaterThanOrEqual(10);
});
