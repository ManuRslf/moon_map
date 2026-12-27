import {
  boxOf,
  centreOf,
  credits,
  expect,
  mapRegion,
  markerOffsetFromCentre,
  moonCard,
  openDrawer,
  openPill,
  openSettings,
  PARIS,
  pill,
  pillPanel,
  showMore,
  test,
  moreInfo,
  openMoonInfo,
} from './support';
import type { Page } from '@playwright/test';

// Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
const PARIS_NOON = `/?${PARIS}&t=2026-12-23T11:00:00Z&refr=1`;

test('the verdict says when to look instead, and goes there', async ({ page }) => {
  await page.goto(PARIS_NOON);
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('The Moon is not up');
  await expect(verdict).toContainText('Next good time');
  await page.getByRole('button', { name: 'Next good time Wed 23 Dec, 18:00' }).click();
  await expect(page).toHaveURL(/t=2026-12-23T17%3A00%3A00Z/);
  await expect(verdict).toContainText('Great time to see the Moon');
  await expect(verdict).toContainText('100% chance of clear sky');
});

test('the page lands simple; "Show more" grows the card, and a visit starts simple again', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  await expect(page.getByRole('region', { name: 'Viewing verdict' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(pill(page, 'Place')).toHaveAttribute('aria-expanded', 'false');
  await expect(pill(page, 'Time')).toHaveAttribute('aria-expanded', 'false');
  const glance = page.getByTestId('moon-glance');
  await expect(glance).toHaveText('Below the horizonFull moon');
  await expect(page.getByTestId('altitude')).toHaveCount(0);

  await showMore(page);
  await expect(page.getByTestId('altitude')).toHaveText('−13.9°');
  // The place and the moment wait in "More details".
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('local-time')).toHaveText('12:00, Wed 23 Dec 2026');
  await expect(page.getByTestId('utc')).toHaveText('2026-12-23 11:00');
  await expect(page.getByTestId('sky')).toHaveText('Daylight');

  await page.reload();
  await expect(glance).toBeVisible();
  await expect(moonCard(page).getByRole('button', { name: 'Show more' })).toBeVisible();
  await expect(page.getByTestId('altitude')).toHaveCount(0);
});

test('Escape closes a panel and focus returns to its pill; one panel at a time', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  const place = await openPill(page, 'Place');
  await expect(place.getByRole('searchbox', { name: 'Find a place' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(place).toBeHidden();
  await expect(pill(page, 'Place')).toBeFocused();

  // The pill again closes it, too.
  await openPill(page, 'Place');
  await pill(page, 'Place').click();
  await expect(place).toBeHidden();

  await openPill(page, 'Place');
  const time = await openPill(page, 'Time');
  await expect(place).toBeHidden();
  await expect(time.getByRole('slider', { name: 'Time on the timeline' })).toBeFocused();
  await expect(pill(page, 'Place')).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Escape');
  await expect(pill(page, 'Time')).toBeFocused();

  // From the keyboard, too: Enter on the pill opens the panel at its first field.
  await page.keyboard.press('Enter');
  await expect(time.getByRole('slider', { name: 'Time on the timeline' })).toBeFocused();
});

test('from the skip link, Tab reaches the pills before the map', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await page.getByRole('link', { name: 'Skip to the Moon' }).focus();
  await page.keyboard.press('Tab');
  await expect(pill(page, 'Place')).toBeFocused();
});

test('a panel opening over the card leaves the map still', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  // The card and the panel cover the same width: the map has no reason to move. Every frame for
  // 800 ms, the observer's distance from where it started (e2e has no DOM types: a string).
  const drift = page.evaluate<number>(`(async () => {
    const marker = document.querySelector('#map-region [role="img"][aria-label="Observer"]');
    const at = () => marker.getBoundingClientRect();
    const start = at();
    let drift = 0;
    const end = performance.now() + 800;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const now = at();
      drift = Math.max(drift, Math.hypot(now.x - start.x, now.y - start.y));
    }
    return drift;
  })()`);
  await pill(page, 'Place').click();
  await expect(pillPanel(page, 'Place')).toBeVisible();
  expect(await drift).toBeLessThan(3);
});

test('a tap on the map closes the place panel and leaves the observer where it is', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  await openPill(page, 'Place');
  const before = new URL(page.url()).searchParams;
  await page.mouse.click(900, 450);
  await expect(pillPanel(page, 'Place')).toBeHidden();
  const after = new URL(page.url()).searchParams;
  expect(after.get('lat')).toBe(before.get('lat'));
  expect(after.get('lon')).toBe(before.get('lon'));
  expect(after.get('place')).toBe('Paris');
});

test('the skip link reaches the Moon card even while a panel covers it', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await openPill(page, 'Place');
  await page.getByRole('link', { name: 'Skip to the Moon' }).focus();
  await page.keyboard.press('Enter');
  await expect(pillPanel(page, 'Place')).toBeHidden();
  await expect(moonCard(page)).toBeFocused();
});

test('technical terms explain themselves on hover and on keyboard focus', async ({ page }) => {
  await page.goto(PARIS_NOON);
  // From the keyboard: a term's tip opens on keyboard focus, which a mouse click would undo.
  await moonCard(page).getByRole('button', { name: 'Show more' }).press('Enter');
  const term = page.locator('dt').getByText('Altitude');
  const tip = page.getByRole('tooltip', {
    name: 'Angle above the horizon. Negative means below it.',
  });
  await term.hover();
  await expect(tip).toBeVisible();
  await page.mouse.move(700, 700);
  await expect(tip).toBeHidden();

  await term.focus();
  await expect(tip).toBeVisible();
  await expect(term).toHaveAccessibleDescription(
    'Angle above the horizon. Negative means below it.',
  );
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});

test('details wait in drawers; every credit is in Settings › About', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await expect(page.getByRole('textbox', { name: 'Latitude' })).toHaveCount(0);
  await openPill(page, 'Place');
  await openDrawer(page, 'Manual location');
  await expect(page.getByRole('textbox', { name: 'Latitude' })).toHaveValue('48.8566');

  const settings = await openSettings(page);
  await openDrawer(page, 'About');
  await expect(settings.getByRole('link', { name: 'Open-Meteo.com' })).toHaveCount(2);
  await expect(credits(page)).toBeInViewport();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const observer = (page: Page) => mapRegion(page).getByRole('img', { name: 'Observer' });

  test('it opens on the map alone: the Moon waits behind More info, at the bottom right', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await expect(pill(page, 'Place')).toBeVisible();
    await expect(pill(page, 'Time')).toBeVisible();
    await expect(moonCard(page)).toBeHidden();
    await expect(page.getByTestId('verdict')).toBeHidden();
    const button = await boxOf(moreInfo(page));
    expect(390 - (button.x + button.width)).toBeLessThanOrEqual(24);
    expect(844 - (button.y + button.height)).toBeLessThanOrEqual(24);
    expect(button.height).toBeGreaterThanOrEqual(40);
    await expect(observer(page)).toBeInViewport();

    const card = await openMoonInfo(page);
    await expect(card.getByTestId('verdict')).toBeVisible();
    await expect(moreInfo(page)).toBeHidden();
    await card.getByRole('button', { name: 'Hide the Moon' }).click();
    await expect(card).toBeHidden();
    await expect(moreInfo(page)).toBeFocused();
  });

  test('the grown card and the time sheet each leave the observer in view above them', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await openMoonInfo(page);
    await showMore(page);
    const card = moonCard(page);
    // At most two thirds of the screen for the card, half for the sheet.
    await expect.poll(async () => (await boxOf(card)).height).toBeLessThanOrEqual(0.66 * 844 + 1);
    await expect
      .poll(async () => (await centreOf(observer(page))).y < (await boxOf(card)).y)
      .toBe(true);

    const sheet = await openPill(page, 'Time');
    await expect.poll(async () => (await boxOf(sheet)).height).toBeLessThanOrEqual(0.5 * 844 + 1);
    await expect
      .poll(async () => (await centreOf(observer(page))).y < (await boxOf(sheet)).y)
      .toBe(true);
  });

  test('the place panel sends the grown card away: the observer stays in view below it', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await openMoonInfo(page);
    await showMore(page);
    const panel = await openPill(page, 'Place');
    await expect(moonCard(page)).toBeHidden();
    await expect
      .poll(async () => {
        const [marker, box] = await Promise.all([centreOf(observer(page)), boxOf(panel)]);
        return marker.y > box.y + box.height && marker.y < 844;
      })
      .toBe(true);

    await page.keyboard.press('Escape');
    await expect(moonCard(page).getByRole('button', { name: 'Show less' })).toBeVisible();
  });
});

test.describe('on a phone, the verdict at a glance', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const picture = (page: Page) => moreInfo(page).locator('[data-outlook]');

  test('More info carries the verdict’s picture, or none when the verdict is off', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await expect(picture(page)).toHaveAttribute('data-outlook', 'down');
    await expect(moreInfo(page)).toHaveAccessibleName('More info The Moon is not up');
    await page.goto(`/?${PARIS}&t=2026-12-23T20:00:00Z`);
    await expect(picture(page)).toHaveAttribute('data-outlook', 'up');
    await expect(moreInfo(page)).toHaveAccessibleName('More info Great time to see the Moon');
    // Small enough to leave the button as low as without it.
    expect((await boxOf(picture(page))).width).toBeCloseTo(32, 0);
    const { height } = await boxOf(moreInfo(page));

    await openSettings(page);
    await page.getByRole('switch', { name: 'Viewing verdict' }).uncheck();
    await page.keyboard.press('Escape');
    await expect(moreInfo(page)).toHaveAccessibleName('More info');
    await expect(picture(page)).toHaveCount(0);
    expect((await boxOf(moreInfo(page))).height).toBeCloseTo(height, 0);
  });
});

for (const [name, width, height] of [
  ['upright', 390, 844],
  ['small and upright', 320, 568],
  ['sideways', 844, 390],
  ['small and sideways', 667, 375],
] as const) {
  test.describe(`on a phone, ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('the time slider is in view as soon as Time opens', async ({ page }) => {
      await page.goto(PARIS_NOON);
      await pill(page, 'Time').tap();
      const slider = pillPanel(page, 'Time').getByRole('slider', { name: 'Time on the timeline' });
      await expect(slider).toBeInViewport({ ratio: 1 });
      await expect(pillPanel(page, 'Time').getByTestId('timeline-window')).toBeInViewport({
        ratio: 1,
      });
    });
  });
}

test.describe('on a phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const observer = (page: Page) => mapRegion(page).getByRole('img', { name: 'Observer' });

  test('the map keeps the screen; More info opens the card on the left, the place in view beside it', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await expect(moonCard(page)).toBeHidden();
    await expect(page.getByTestId('verdict')).toBeHidden();
    const button = await boxOf(moreInfo(page));
    expect(844 - (button.x + button.width)).toBeLessThanOrEqual(24);
    expect(390 - (button.y + button.height)).toBeLessThanOrEqual(24);

    const card = await openMoonInfo(page);
    await expect(card.getByTestId('verdict')).toBeVisible();
    const box = await boxOf(card);
    expect(box.x + box.width).toBeLessThanOrEqual(844 / 2);
    expect(box.y + box.height).toBeLessThanOrEqual(390);
    await expect
      .poll(async () => (await centreOf(observer(page))).x > box.x + box.width)
      .toBe(true);
    await expect(observer(page)).toBeInViewport();
  });
});

test.describe('on an iPad', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test('a tap opens a panel without focusing a field: no keyboard or calendar pops up', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await pill(page, 'Time').tap();
    const time = pillPanel(page, 'Time');
    await expect(time).toBeVisible();
    await expect(time.getByRole('slider', { name: 'Time on the timeline' })).not.toBeFocused();

    await pill(page, 'Place').tap();
    const place = pillPanel(page, 'Place');
    await expect(place).toBeVisible();
    await expect(place.getByRole('searchbox', { name: 'Find a place' })).not.toBeFocused();
  });
});
