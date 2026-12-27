import type { Locator, Page } from '@playwright/test';
import {
  boxOf,
  drawFinger,
  expect,
  isChromium,
  line,
  moonCard,
  moreInfo,
  openInfo,
  openPlace,
  PARIS,
  placeCard,
  placePill,
  settled,
  showMore,
  test,
  timeSlider,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/** A grip near the top of a card, away from its buttons. */
async function grip(card: Locator) {
  const box = await settled(card);
  return { box, at: { x: box.x + box.width / 2, y: box.y + 24 } };
}

/** What is seen of a card: its box less what its clip takes away on each side, px. */
interface Seen {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * How much of a card shows along the next time it grows or shrinks: at the start, every tenth of
 * the way, and once it is over (e2e has no DOM types). It is stopped as it starts and moved on step
 * by step: a busy computer draws too few frames of it to judge. Resolves once it is watching, to
 * what then waits for the end: a tap sent meanwhile can overtake it.
 */
async function nextGrowth(
  page: Page,
  card: 'moon-card' | 'place-card',
): Promise<() => Promise<Seen[]>> {
  await page.evaluate(`window.growth = new Promise((done, failed) => {
    const card = document.getElementById('${card}');
    const slot = card.closest('[class*="slot"]');
    const glass = slot === card ? card.firstElementChild : card;
    // The place's card has no edge: the glow behind it grows, by its sides.
    const glow = slot.querySelector('[class*="shade"]');
    const seen = () => {
      if (glow) {
        const { top, right, bottom, left } = glow.getBoundingClientRect();
        return { top, right, bottom, left };
      }
      const box = slot.getBoundingClientRect();
      // inset(top right bottom left round …); a side can stand for the ones after it, and be a
      // length, a share of the box, or calc() of both.
      const sides = getComputedStyle(glass).clipPath
        .replace(/^inset\\(/, '').split(' round ')[0].match(/calc\\([^)]*\\)|[^ )]+/g) ?? [];
      const px = (side, whole) => [...side.matchAll(/([+-] )?(-?[\\d.]+)(px|%)/g)].reduce(
        (sum, [, sign, n, unit]) => sum + (sign === '- ' ? -1 : 1) * (unit === '%' ? (n / 100) * whole : +n), 0);
      const [a = '0px', b = a, c = a, d = b] = sides[0] === 'none' ? [] : sides;
      const cut = [px(a, box.height), px(b, box.width), px(c, box.height), px(d, box.width)]
        .map((side) => Math.max(0, Math.round(side)));
      return { top: box.top + cut[0], right: box.right - cut[1], bottom: box.bottom - cut[2], left: box.left + cut[3] };
    };
    new MutationObserver((_, observer) => {
      observer.disconnect();
      const moves = glow
        ? glow.getAnimations()
        : glass.getAnimations().filter((move) => move.transitionProperty === 'clip-path');
      const steps = [];
      // The rest waits, too: what hides the card at the end must not come first.
      const all = slot.getAnimations({ subtree: true });
      for (const move of all) move.pause();
      for (let step = 0; step < 10 && moves.length > 0; step++) {
        for (const move of moves) move.currentTime = (move.effect.getComputedTiming().duration * step) / 10;
        steps.push(seen());
      }
      for (const move of all) move.play();
      // Fails when something breaks it off on its way.
      Promise.all(moves.map((move) => move.finished)).then(() => {
        if (!slot.hidden) steps.push(seen());
        done(steps);
      }, failed);
    }).observe(slot, { attributeFilter: ['hidden'] });
  });
  0; // Not the promise: it would be waited for.`);
  return () => page.evaluate<Seen[]>('window.growth');
}

const widths = (steps: readonly Seen[]) => steps.map(({ left, right }) => Math.round(right - left));
const heights = (steps: readonly Seen[]) =>
  steps.map(({ top, bottom }) => Math.round(bottom - top));

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // The last: how far the glow behind the words stays inside the button.
  for (const [card, button, open, id, inset] of [
    ['More info', moreInfo, openInfo, 'moon-card', 0],
    ['the place', placePill, openPlace, 'place-card', 10],
  ] as const) {
    test(`${card} grows out of its button, and shrinks back into it`, async ({ page }) => {
      await page.goto(PARIS_EVENING);
      const { x, y, width, height } = await boxOf(button(page));
      const soft = 2 * inset;
      const up = await nextGrowth(page, id);
      const opened = await open(page);
      const growing = await up();
      // First just the button, where it is.
      const [first] = growing;
      expect(Math.abs((first?.left ?? 0) - x - inset)).toBeLessThanOrEqual(1);
      expect(Math.abs((first?.top ?? 0) - y - inset)).toBeLessThanOrEqual(1);
      expect(Math.abs((widths(growing)[0] ?? 0) - width + soft)).toBeLessThanOrEqual(1);
      expect(Math.abs((heights(growing)[0] ?? 0) - height + soft)).toBeLessThanOrEqual(1);
      // Then ever larger, to the whole card.
      expect(widths(growing)).toEqual(widths(growing).toSorted((a, b) => a - b));
      expect(heights(growing)).toEqual(heights(growing).toSorted((a, b) => a - b));
      const whole = await settled(opened);
      expect(widths(growing).at(-1)).toBe(Math.round(whole.width));
      expect(heights(growing).at(-1)).toBe(Math.round(whole.height));
      // Nothing scrolled to reach it while it was still growing.
      expect(await page.evaluate<number>(`document.getElementById('map-region').scrollTop`)).toBe(
        0,
      );

      const down = await nextGrowth(page, id);
      await opened.getByRole('button', { name: 'Close' }).tap();
      const shrinking = await down();
      await expect(opened).toBeHidden();
      await expect(button(page)).toBeVisible();
      expect(heights(shrinking)).toEqual(heights(shrinking).toSorted((a, b) => b - a));
      expect(heights(shrinking)[0]).toBe(Math.round(whole.height));
    });
  }

  test('a swipe down closes the card', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at } = await grip(await openInfo(page));
    await drawFinger(page, line(at, { x: at.x + 6, y: at.y + 160 }));
    await expect(moonCard(page)).toBeHidden();
    await expect(moreInfo(page)).toBeFocused();
  });

  test('a small slow pull lets the card back up', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at, box } = await grip(await openInfo(page));
    await drawFinger(page, line(at, { x: at.x, y: at.y + 40 }), { restMs: 200 });
    await page.waitForTimeout(300);
    expect(await settled(moonCard(page))).toEqual(box);
  });

  test('a finger that scrolls the details only scrolls them', async ({ page }) => {
    test.skip(!isChromium(page), 'only a real finger scrolls');
    await page.goto(PARIS_EVENING);
    await openInfo(page);
    await showMore(page);
    const { box } = await grip(moonCard(page));
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await drawFinger(page, line(middle, { x: middle.x, y: middle.y - 200 }));
    const scrolled = () => page.evaluate<number>(`document.getElementById('moon-card').scrollTop`);
    await expect.poll(scrolled).toBeGreaterThan(100);
    await page.waitForTimeout(400);
    await drawFinger(page, line(middle, { x: middle.x, y: middle.y + 90 }), { restMs: 150 });
    await expect(moonCard(page)).toBeVisible();
    expect((await settled(moonCard(page))).y).toBe(box.y);
  });

  test('the time slider keeps the finger to itself', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    await openInfo(page);
    const slider = await settled(timeSlider(page));
    const from = { x: slider.x + slider.width / 2, y: slider.y + slider.height / 2 };
    await drawFinger(page, line(from, { x: from.x + 60, y: from.y + 150 }));
    await page.waitForTimeout(300);
    await expect(moonCard(page)).toBeVisible();
  });

  test('the place card leaves with a swipe up', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const place = await openPlace(page);
    const top = await grip(place);
    await drawFinger(page, line(top.at, { x: top.at.x, y: top.at.y - 80 }, 4));
    await expect(place).toBeHidden();
    await expect(placePill(page)).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('on a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the card leaves downwards there, too', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at } = await grip(await openInfo(page));
    await drawFinger(page, line(at, { x: at.x + 6, y: at.y + 160 }));
    await expect(moonCard(page)).toBeHidden();
  });
});

test.describe('with reduced motion', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  });

  test('the card is simply there', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const steps = await nextGrowth(page, 'moon-card');
    await moreInfo(page).tap();
    const { width, height } = await settled(moonCard(page));
    const seen = await steps();
    expect(widths(seen)).toEqual([Math.round(width)]);
    expect(heights(seen)).toEqual([Math.round(height)]);
    await expect(placeCard(page)).toBeHidden();
  });
});
