import type { Page } from '@playwright/test';
import {
  boxOf,
  centreOf,
  closeCard,
  credits,
  expect,
  mapRegion,
  markerOffsetFromCentre,
  moonCard,
  moreInfo,
  openDrawer,
  openInfo,
  openPlace,
  openSettings,
  PARIS,
  placeCard,
  placePill,
  showMore,
  tape,
  test,
  timeSlider,
} from './support';

// Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
const PARIS_NOON = `/?${PARIS}&t=2026-12-23T11:00:00Z&refr=1`;
const observer = (page: Page) => mapRegion(page).getByRole('img', { name: 'Observer' });

test('the verdict says when to look instead, and goes there', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await openInfo(page);
  const verdict = page.getByTestId('verdict');
  await expect(verdict).toContainText('The Moon is not up');
  await expect(verdict).toContainText('Next good time');
  await page.getByRole('button', { name: 'Next good time Wed 23 Dec, 18:00' }).click();
  await expect(page).toHaveURL(/t=2026-12-23T17%3A00%3A00Z/);
  await expect(verdict).toContainText('Great time to see the Moon');
  await expect(verdict).toContainText('100% chance of clear sky');
});

test('the page lands on the map alone; "Show more" grows the card, and a visit starts simple again', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  await expect(moreInfo(page)).toBeVisible();
  await expect(moonCard(page)).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(placePill(page)).toHaveAttribute('aria-expanded', 'false');

  await openInfo(page);
  await expect(page.getByTestId('moon-glance')).toHaveText('Below the horizonFull moon');
  await expect(page.getByTestId('altitude')).toHaveCount(0);

  await showMore(page);
  await expect(page.getByTestId('altitude')).toHaveText('−13.9°');
  // The place and the moment wait in "More details".
  await openDrawer(page, 'More details');
  await expect(page.getByTestId('local-time')).toHaveText('12:00, Wed 23 Dec 2026');
  await expect(page.getByTestId('utc')).toHaveText('2026-12-23 11:00');
  await expect(page.getByTestId('sky')).toHaveText('Daylight');

  await page.reload();
  await expect(moreInfo(page)).toBeVisible();
  await expect(moonCard(page)).toBeHidden();
  const card = await openInfo(page);
  await expect(card.getByRole('button', { name: 'Show more' })).toBeVisible();
  await expect(page.getByTestId('altitude')).toHaveCount(0);
});

test('Escape closes a card and focus returns to its button; one card at a time', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  const place = await openPlace(page);
  await expect(place.getByRole('searchbox', { name: 'Find a place' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(place).toBeHidden();
  await expect(placePill(page)).toBeFocused();

  // From the keyboard, too: Enter on the button opens the card at its first field.
  await page.keyboard.press('Enter');
  await expect(place.getByRole('searchbox', { name: 'Find a place' })).toBeFocused();

  // And another button reached with Tab closes it.
  await page.getByRole('button', { name: 'Settings', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await expect(place).toBeHidden();
  await expect(placePill(page)).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Escape');

  await openInfo(page);
  await expect(moonCard(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(moonCard(page)).toBeHidden();
  await expect(moreInfo(page)).toBeFocused();
});

test('from the skip link, Tab reaches the place, then the time and the date, before the map', async ({
  page,
}) => {
  await page.goto(PARIS_NOON);
  await page.getByRole('link', { name: 'Skip to the Moon' }).focus();
  await page.keyboard.press('Tab');
  await expect(placePill(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(tape(page, 'Time')).toBeFocused();
});

// A place chosen is flown to next, and beside More info a wide map has room: no reason to move.
for (const [name, open] of [
  ['the place card', openPlace],
  ['More info', openInfo],
] as const) {
  test(`${name} opening and closing over a wide map leaves it still`, async ({ page }) => {
    await page.goto(PARIS_NOON);
    await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
    // In every frame, the observer's distance from where it started (e2e has no DOM types: a string).
    await page.evaluate(`(() => {
      const marker = document.querySelector('#map-region [role="img"][aria-label="Observer"]');
      const start = marker.getBoundingClientRect();
      window.drift = 0;
      const look = () => {
        const now = marker.getBoundingClientRect();
        window.drift = Math.max(window.drift, Math.hypot(now.x - start.x, now.y - start.y));
        requestAnimationFrame(look);
      };
      look();
    })()`);
    await open(page);
    await page.waitForTimeout(600);
    await closeCard(page);
    await page.waitForTimeout(600);
    expect(await page.evaluate<number>('window.drift')).toBeLessThan(1);
  });
}

test('on a phone on its side More info makes the map step aside, and closing it brings it back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(PARIS_NOON);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  const alone = await centreOf(observer(page));
  const card = await openInfo(page);
  await expect
    .poll(async () => (await centreOf(observer(page))).x)
    .toBeLessThan((await boxOf(card)).x - 100);
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  await closeCard(page);
  await expect
    .poll(async () => {
      const { x, y } = await centreOf(observer(page));
      return Math.hypot(x - alone.x, y - alone.y);
    })
    .toBeLessThan(2);
});

test('the skip link reaches the Moon card even while another card is open', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await openPlace(page);
  await page.getByRole('link', { name: 'Skip to the Moon' }).focus();
  await page.keyboard.press('Enter');
  await expect(placeCard(page)).toBeHidden();
  await expect(moonCard(page)).toBeFocused();
});

test('technical terms explain themselves on hover and on keyboard focus', async ({ page }) => {
  await page.goto(PARIS_NOON);
  await openInfo(page);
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
  await openPlace(page);
  await openDrawer(page, 'Coordinates');
  await expect(page.getByRole('textbox', { name: 'Latitude' })).toHaveValue('48.8566');
  await closeCard(page);

  const settings = await openSettings(page);
  await openDrawer(page, 'About');
  await expect(settings.getByRole('link', { name: 'Open-Meteo.com' })).toHaveCount(2);
  await expect(settings.getByText(/NASA/)).toBeVisible();
  await expect(credits(page)).toBeInViewport();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('it opens on the map alone: the Moon waits behind More info, at the bottom right', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await expect(placePill(page)).toBeVisible();
    await expect(tape(page, 'Date')).toBeVisible();
    await expect(moonCard(page)).toBeHidden();
    await expect(page.getByTestId('verdict')).toBeHidden();
    const button = await boxOf(moreInfo(page));
    expect(390 - (button.x + button.width)).toBeLessThanOrEqual(24);
    expect(844 - (button.y + button.height)).toBeLessThanOrEqual(24);
    expect(button.height).toBeGreaterThanOrEqual(40);
    await expect(observer(page)).toBeInViewport();

    const card = await openInfo(page);
    await expect(card.getByTestId('verdict')).toBeVisible();
    await expect(moreInfo(page)).toBeHidden();
    await card.getByRole('button', { name: 'Close' }).click();
    await expect(card).toBeHidden();
    await expect(moreInfo(page)).toBeFocused();
  });

  test('the grown card leaves the observer in view above it', async ({ page }) => {
    await page.goto(PARIS_NOON);
    const card = await showMore(page);
    // At most three quarters of the screen.
    await expect.poll(async () => (await boxOf(card)).height).toBeLessThanOrEqual(0.75 * 844);
    await expect
      .poll(async () => (await centreOf(observer(page))).y < (await boxOf(card)).y)
      .toBe(true);
    await expect(observer(page)).toBeInViewport({ ratio: 1 });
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
    await closeCard(page);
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

    test('the time slider is in view as soon as More info opens', async ({ page }) => {
      await page.goto(PARIS_NOON);
      await moreInfo(page).tap();
      await expect(timeSlider(page)).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('timeline-moment')).toBeInViewport({ ratio: 1 });
    });
  });
}

test.describe('on a phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the map keeps the screen; More info opens the card on the right, the place in view beside it', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    await expect(moonCard(page)).toBeHidden();
    await expect(page.getByTestId('verdict')).toBeHidden();
    const button = await boxOf(moreInfo(page));
    expect(844 - (button.x + button.width)).toBeLessThanOrEqual(24);
    expect(390 - (button.y + button.height)).toBeLessThanOrEqual(24);

    const card = await openInfo(page);
    await expect(card.getByTestId('verdict')).toBeVisible();
    const box = await boxOf(card);
    expect(box.x).toBeGreaterThanOrEqual(844 / 2);
    expect(box.y + box.height).toBeLessThanOrEqual(390);
    await expect.poll(async () => (await centreOf(observer(page))).x < box.x).toBe(true);
    await expect(observer(page)).toBeInViewport();
  });
});

test.describe('on an iPad', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test('a tap opens the place without focusing a field: no keyboard pops up', async ({ page }) => {
    await page.goto(PARIS_NOON);
    await placePill(page).tap();
    await expect(placeCard(page)).toBeVisible();
    await expect(
      placeCard(page).getByRole('searchbox', { name: 'Find a place' }),
    ).not.toBeFocused();
  });

  test('a search puts the keyboard away: the places found are above the field', async ({
    page,
  }) => {
    await page.goto(PARIS_NOON);
    const field = (await openPlace(page)).getByRole('searchbox', { name: 'Find a place' });
    await field.fill('Paris');
    await field.press('Enter');
    await expect(placeCard(page).getByRole('list', { name: 'Matching places' })).toBeVisible();
    await expect(field).not.toBeFocused();
  });
});
