import type { Page } from '@playwright/test';
import {
  backdrop,
  boxOf,
  centreOf,
  closeCard,
  drawFinger,
  expect,
  isChromium,
  line,
  openInfo,
  openPlace,
  openSettings,
  PARIS,
  test,
  timeSlider,
} from './support';

const EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/**
 * Watches how strongly the backdrop shows, on every frame from its next change on until it has
 * settled (e2e has no DOM types). Resolves once it is watching, to what then waits for the end: a
 * press sent meanwhile can overtake it.
 */
async function nextFade(page: Page): Promise<() => Promise<number[]>> {
  await page.evaluate(`{
    const element = document.querySelector('[data-testid="backdrop"]');
    const seen = [];
    const look = () => seen.push(Number(getComputedStyle(element).opacity));
    look();
    window.fade = new Promise((done) => {
      new MutationObserver((_, observer) => {
        observer.disconnect();
        const start = performance.now();
        const next = () => {
          look();
          if (performance.now() - start < 500) requestAnimationFrame(next); else done(seen);
        };
        next();
      }).observe(element, { attributeFilter: ['data-open', 'data-clear'] });
    });
    0; // Not the promise: it would be waited for.
  }`);
  return () => page.evaluate<number[]>('window.fade');
}
const partly = (shade: number) => shade > 0 && shade < 1;

for (const [name, open] of [
  ['place', openPlace],
  ['More info', openInfo],
  ['Settings', openSettings],
] as const) {
  test(`the ${name} card blurs the map while it is open, fading in and out`, async ({ page }) => {
    await page.goto(EVENING);
    await expect(backdrop(page)).toHaveCSS('opacity', '0');
    await expect(backdrop(page)).toHaveCSS('visibility', 'hidden');
    const coming = await nextFade(page);
    await open(page);
    const shades = await coming();
    expect(shades.some(partly)).toBe(true);
    await expect(backdrop(page)).toHaveCSS('opacity', '1');
    const [{ blur }] = [
      await page.evaluate<{ blur: string }>(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="backdrop"]'));
        return { blur: style.backdropFilter ?? style.webkitBackdropFilter };
      })()`),
    ];
    expect(blur).toMatch(/^blur\(\d/);
    await closeCard(page);
    await expect(backdrop(page)).toHaveCSS('opacity', '0');
    await expect(backdrop(page)).toHaveCSS('visibility', 'hidden');
  });
}

test('a tap beside a card closes it, and does nothing to the map', async ({ page }) => {
  await page.goto(EVENING);
  for (const open of [openPlace, openInfo, openSettings]) {
    const card = await open(page);
    await page.mouse.click(620, 330);
    await expect(card).toBeHidden();
    await page.waitForTimeout(350);
    await expect(page).toHaveURL(/place=Paris/);
  }
});

test('while the time slider is held the map behind is sharp, then blurs again', async ({
  page,
}) => {
  await page.goto(EVENING);
  await openInfo(page);
  await expect(backdrop(page)).toHaveCSS('opacity', '1');
  const { x, y } = await centreOf(timeSlider(page));
  const { width } = await boxOf(timeSlider(page));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - width / 4, y, { steps: 5 });
  await expect(backdrop(page)).toHaveCSS('opacity', '0');
  const back = await nextFade(page);
  await page.mouse.up();
  const shades = await back();
  expect(shades.some(partly)).toBe(true);
  await expect(backdrop(page)).toHaveCSS('opacity', '1');
});

test('moving the time with the keys clears the map once, until they rest', async ({ page }) => {
  await page.goto(EVENING);
  await openInfo(page);
  await expect(backdrop(page)).toHaveCSS('opacity', '1');
  await timeSlider(page).focus();
  await page.evaluate(`{
    window.changes = [];
    const element = document.querySelector('[data-testid="backdrop"]');
    new MutationObserver(() => window.changes.push(element.dataset.clear))
      .observe(element, { attributeFilter: ['data-clear'] });
  }`);
  // One key after the other: no blinking between them.
  for (let k = 0; k < 5; k++) await page.keyboard.press('ArrowRight', { delay: 30 });
  await expect(backdrop(page)).toHaveCSS('opacity', '0');
  await expect(backdrop(page)).toHaveCSS('opacity', '1');
  expect(await page.evaluate<string[]>('window.changes')).toEqual(['true', 'false']);
});

test('pulling the graph moves the time as the slider does', async ({ page }) => {
  await page.goto(EVENING);
  await openInfo(page);
  const chart = page.getByTestId('altitude-chart');
  const { x, y } = await centreOf(chart);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 6 });
  await expect(backdrop(page)).toHaveCSS('opacity', '0');
  const held = page.url();
  await page.mouse.up();
  await expect(backdrop(page)).toHaveCSS('opacity', '1');
  // Let go, it stays where it was pulled to.
  await page.waitForTimeout(400);
  await expect(page).not.toHaveURL(/t=2026-12-23T20%3A00%3A00Z/);
  expect(page.url().length).toBe(held.length);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a finger on the slider clears the map until it is lifted', async ({ page }) => {
    test.skip(!isChromium(page), 'only a real finger holds; the mouse does it above');
    await page.goto(EVENING);
    await openInfo(page);
    await expect(backdrop(page)).toHaveCSS('opacity', '1');
    const { x, y } = await centreOf(timeSlider(page));
    const drawn = drawFinger(page, line({ x, y }, { x: x - 60, y }), { restMs: 700 });
    await expect(backdrop(page)).toHaveCSS('opacity', '0');
    await drawn;
    await expect(backdrop(page)).toHaveCSS('opacity', '1');
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the blur is simply there', async ({ page }) => {
    await page.goto(EVENING);
    const coming = await nextFade(page);
    await openPlace(page);
    expect(new Set(await coming())).toEqual(new Set([0, 1]));
  });
});
