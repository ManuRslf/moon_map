import type { Locator, Page } from '@playwright/test';
import {
  boxOf,
  drawFinger,
  expect,
  isChromium,
  line,
  moonCard,
  moreInfo,
  openMoonInfo,
  openPill,
  PARIS,
  pill,
  showMore,
  test,
} from './support';

const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/** Waits until it no longer moves, and says where it is. */
async function settled(locator: Locator) {
  let last = await boxOf(locator);
  await expect
    .poll(async () => {
      const before = last;
      last = await boxOf(locator);
      return Math.hypot(last.x - before.x, last.y - before.y);
    })
    .toBe(0);
  return last;
}

/** A grip near the top of a card, away from its buttons. */
async function grip(card: Locator) {
  const box = await settled(card);
  return { box, at: { x: box.x + box.width / 2, y: box.y + 24 } };
}

/**
 * The Moon card's top edge along its next slide, px: at the start, every tenth of the way, and once
 * it is over (e2e has no DOM types). The slide is stopped as it starts and moved on step by step: a
 * busy computer draws too few frames of it to judge, and around its end Safari's engine answers with
 * an old place of the card, while the screen shows the right one (checked on films).
 */
const nextSlide = (page: Page) =>
  page.evaluate<number[]>(`new Promise((done, failed) => {
    const slot = document.getElementById('moon-card').parentElement;
    const top = () => slot.getBoundingClientRect().top;
    new MutationObserver((_, observer) => {
      observer.disconnect();
      const slides = slot.getAnimations();
      const tops = [];
      for (const slide of slides) slide.pause();
      for (let step = 0; step < 10 && slides.length > 0; step++) {
        for (const slide of slides) {
          slide.currentTime = (slide.effect.getComputedTiming().duration * step) / 10;
        }
        tops.push(top());
      }
      for (const slide of slides) slide.play();
      // Fails when something breaks the slide off on its way.
      Promise.all(slides.map((slide) => slide.finished)).then(() => {
        const settle = () => {
          if (slot.getAnimations().length > 0) return requestAnimationFrame(settle);
          if (!slot.hidden) tops.push(top());
          done(tops);
        };
        settle();
      }, failed);
    }).observe(slot, { attributeFilter: ['hidden'] });
  })`);

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the card slides up from the bottom, and back down', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const up = nextSlide(page);
    await moreInfo(page).tap();
    const rising = await up;
    const { y } = await settled(moonCard(page));
    expect(rising[0]).toBeGreaterThan(y + 50);
    expect(rising.at(-1)).toBe(y);
    expect(rising).toEqual(rising.toSorted((a, b) => b - a));
    // Nothing scrolled to reach it while it was still out of view.
    expect(await page.evaluate<number>(`document.getElementById('map-region').scrollTop`)).toBe(0);

    const down = nextSlide(page);
    await moonCard(page).getByRole('button', { name: 'Hide the Moon' }).tap();
    const falling = await down;
    await expect(moonCard(page)).toBeHidden();
    expect(falling[0]).toBe(y);
    expect(falling.at(-1)).toBeGreaterThan(y + 50);
    expect(falling).toEqual(falling.toSorted((a, b) => a - b));
  });

  test('a swipe down closes the card', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at } = await grip(await openMoonInfo(page));
    await drawFinger(page, line(at, { x: at.x + 6, y: at.y + 160 }));
    await expect(moonCard(page)).toBeHidden();
    await expect(moreInfo(page)).toBeFocused();
  });

  test('a small slow pull lets the card back up', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at, box } = await grip(await openMoonInfo(page));
    await drawFinger(page, line(at, { x: at.x, y: at.y + 40 }), { restMs: 200 });
    await page.waitForTimeout(300);
    expect(await settled(moonCard(page))).toEqual(box);
  });

  test('a finger that scrolls the details only scrolls them', async ({ page }) => {
    test.skip(!isChromium(page), 'only a real finger scrolls');
    await page.goto(PARIS_EVENING);
    await openMoonInfo(page);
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
    const time = await openPill(page, 'Time');
    const slider = await settled(time.getByRole('slider', { name: 'Time on the timeline' }));
    const from = { x: slider.x + slider.width / 2, y: slider.y + slider.height / 2 };
    await drawFinger(page, line(from, { x: from.x + 60, y: from.y + 150 }));
    await page.waitForTimeout(300);
    await expect(time).toBeVisible();
  });

  test('the place panel leaves with a swipe up, the time panel with a swipe down', async ({
    page,
  }) => {
    await page.goto(PARIS_EVENING);
    const place = await openPill(page, 'Place');
    const top = await grip(place);
    await drawFinger(page, line(top.at, { x: top.at.x, y: top.at.y - 80 }, 4));
    await expect(place).toBeHidden();
    await expect(pill(page, 'Place')).toHaveAttribute('aria-expanded', 'false');

    const time = await openPill(page, 'Time');
    const low = await grip(time);
    await drawFinger(page, line(low.at, { x: low.at.x, y: low.at.y + 200 }));
    await expect(time).toBeHidden();
  });
});

test.describe('on a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the card leaves to the left', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const { at } = await grip(await openMoonInfo(page));
    await drawFinger(page, line(at, { x: at.x - 130, y: at.y + 10 }));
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
    const tops = nextSlide(page);
    await moreInfo(page).tap();
    const { y } = await settled(moonCard(page));
    expect(new Set(await tops)).toEqual(new Set([y]));
  });
});
