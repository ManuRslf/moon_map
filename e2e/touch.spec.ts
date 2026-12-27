import type { Locator, Page } from '@playwright/test';
import {
  boxOf,
  centreOf,
  credits,
  expect,
  isChromium,
  mapRegion,
  moonCard,
  moreInfo,
  openInfo,
  openPlace,
  openSettings,
  PARIS,
  placePill,
  showMore,
  tape,
  test,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;
const FINGER_PX = 44;

/** How wide and high the part of the screen is that presses the target, round its middle, px. */
async function touchArea(target: Locator) {
  // To the middle: at the edge of a card that scrolls, a part of the area would be out of view.
  await target.evaluate(`(element) => element.scrollIntoView({ block: 'center' })`);
  const { x, y } = await centreOf(target);
  return target.page().evaluate<{ width: number; height: number }>(`(() => {
    const pressed = (x, y) => document.elementFromPoint(x, y)?.closest('button, a, summary, [tabindex="0"]');
    const target = pressed(${x}, ${y});
    const reach = (dx, dy) => {
      let n = 0;
      while (n < 60 && pressed(${x} + dx * n, ${y} + dy * n) === target) n += 0.5;
      return n;
    };
    return { width: reach(-1, 0) + reach(1, 0), height: reach(0, -1) + reach(0, 1) };
  })()`);
}

async function expectFingerSized(target: Locator) {
  const { width, height } = await touchArea(target);
  expect(width, 'width').toBeGreaterThanOrEqual(FINGER_PX - 1);
  expect(height, 'height').toBeGreaterThanOrEqual(FINGER_PX - 1);
}

for (const [name, width, height] of [
  ['upright', 390, 844],
  ['on its side', 844, 390],
] as const) {
  test.describe(`a phone ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('small things are easy to tap', async ({ page }) => {
      await page.goto(PARIS_EVENING);
      await expectFingerSized(placePill(page));
      await expectFingerSized(page.getByRole('button', { name: 'Now' }));
      await expectFingerSized(credits(page).getByRole('button'));
      const date = await boxOf(tape(page, 'Date'));
      expect(date.height).toBeGreaterThanOrEqual(FINGER_PX);
      const card = await openInfo(page);
      // All of the card is there to be tapped once it has grown.
      await page.waitForTimeout(400);
      await expectFingerSized(card.locator('[tabindex="0"]').first());
      await showMore(page);
      const terms = card.locator('dt [tabindex="0"]');
      expect(await terms.count()).toBeGreaterThan(3);
      for (const term of await terms.all()) await expectFingerSized(term);
      // A term's area leaves the line above it alone.
      const details = card.locator('summary', { hasText: 'More details' });
      await details.click();
      await expectFingerSized(details);
    });
  });
}

/** What a phone reports: the notch and the bar at the bottom. */
async function withNotch(
  page: Page,
  insets: { top: number; right: number; bottom: number; left: number },
) {
  if (isChromium(page)) {
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets });
    return;
  }
  // Safari's engine takes no notch from a test: the page's own names for it (global.css) do.
  await page.addInitScript(`document.addEventListener('DOMContentLoaded', () => {
    for (const [edge, px] of Object.entries(${JSON.stringify(insets)}))
      document.documentElement.style.setProperty('--safe-' + edge, px + 'px');
  });`);
}

/** The buttons, links and labels in view that reach under the notch or the bottom bar. */
const under = (page: Page, i: { top: number; right: number; bottom: number; left: number }) =>
  page.evaluate<string[]>(`(() => {
    const outside = [];
    const things = 'button, a, input, h2, p, [role="img"], [role="slider"], [data-shown="true"]';
    for (const e of document.querySelectorAll(things)) {
      // A tape shows a part of its days or hours, and fades out at its own ends.
      if (e.parentElement.closest('[role="slider"]')) continue;
      if (e.closest('.visually-hidden, .skip-link') || !e.checkVisibility({ visibilityProperty: true })) continue;
      const r = e.getBoundingClientRect();
      const x = (r.left + r.right) / 2;
      const y = (r.top + r.bottom) / 2;
      // Scrolled away inside a panel: not in view.
      const seen = document.elementFromPoint(x, y);
      if (!seen || !(e.contains(seen) || seen.contains(e))) continue;
      if (r.left < ${i.left} - 0.5 || r.right > innerWidth - ${i.right} + 0.5 ||
          r.top < ${i.top} - 0.5 || r.bottom > innerHeight - ${i.bottom} + 0.5)
        outside.push((e.getAttribute('aria-label') ?? e.textContent).slice(0, 30) + ' ' +
          [r.left, r.top, r.right, r.bottom].map(Math.round).join(' '));
    }
    return outside;
  })()`);

for (const [name, width, height, insets] of [
  ['upright', 390, 844, { top: 59, right: 0, bottom: 34, left: 0 }],
  ['on its side', 844, 390, { top: 0, right: 59, bottom: 21, left: 59 }],
] as const) {
  test.describe(`a phone with a notch, ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('the map reaches the edges, everything on it stays clear of them', async ({ page }) => {
      await withNotch(page, insets);
      await page.goto(PARIS_EVENING);
      const map = await boxOf(mapRegion(page).locator('canvas'));
      expect(map).toEqual({ x: 0, y: 0, width, height });
      await expect(mapRegion(page).getByText(/^Moonrise /)).toBeVisible();
      await expect.poll(() => under(page, insets)).toEqual([]);

      await openInfo(page);
      await page.waitForTimeout(400);
      await expect.poll(() => under(page, insets)).toEqual([]);
      await moonCard(page).getByRole('button', { name: 'Close' }).tap();
      await expect(moreInfo(page)).toBeVisible();

      const place = await openPlace(page);
      await page.waitForTimeout(400);
      await expect.poll(() => under(page, insets)).toEqual([]);
      await place.getByRole('button', { name: 'Close' }).tap();

      const menu = await openSettings(page);
      const box = await boxOf(menu);
      expect(box.x + box.width).toBeLessThanOrEqual(width - insets.right);
      expect(box.y + box.height).toBeLessThanOrEqual(height - insets.bottom);
    });
  });
}

test('the page asks for the whole screen', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    /viewport-fit=cover/,
  );
});
