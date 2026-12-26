import type { Locator, Page } from '@playwright/test';
import {
  boxOf,
  centreOf,
  ELEVATION_M,
  ELEVATION_URL,
  expect,
  MAP_STYLE_URL,
  mapRegion,
  markerOffsetFromCentre,
  moonCard,
  openMoonInfo,
  openSettings,
  openPill,
  PARIS,
  pill,
  placeName,
  test,
} from './support';

/** Paris, 23 Dec 2026 21:00 CET: Moon up in the east; it set at 08:26 and rose at 15:56 that day. */
const PARIS_EVENING = `/?${PARIS}&t=2026-12-23T20:00:00Z`;

/** Counts elevation lookups from now on. */
function countElevationLookups(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.url().startsWith(ELEVATION_URL)) count += 1;
  });
  return () => count;
}

test('shows the observer, the Moon with its phase and where it sets and rises next', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByRole('img', { name: /^Moon: Moon \d+\.\d° E, .+ lit$/ })).toBeVisible();
  await expect(map.getByText('Moonset Thu 09:29', { exact: true })).toBeVisible();
  await expect(map.getByText('Moonrise Thu 17:14', { exact: true })).toBeVisible();
  // The key sits in the Moon card, beside the map.
  const legend = page.getByRole('list', { name: 'Map legend' });
  await expect(legend).toContainText('Moonset Thu 09:29, 313.1° NW');
  await expect(legend).toContainText('Moonrise Thu 17:14, 48.1° NE');
  await expect(legend).toContainText(/Moon now, \d+\.\d° E, above the horizon/);
  // Nothing that is already over.
  await expect(legend).not.toContainText('08:26');
  await expect(legend).not.toContainText('15:56');
});

test('a rise later the same day needs no weekday', async ({ page }) => {
  await page.goto(`/?${PARIS}&t=2026-12-23T11:00:00Z`);
  const legend = page.getByRole('list', { name: 'Map legend' });
  await expect(legend).toContainText('Moonrise 15:56, 45.5° NE');
  await expect(legend).toContainText('Moonset Thu 09:29');
});

test('clicking the map moves the observer there and looks up its elevation', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  const target = { x: box.width / 2 + 150, y: box.height / 2 - 100 };
  const lookups = countElevationLookups(page);
  await canvas.click({ position: target });

  // North-east of Paris; the place name is gone, so the heading shows the coordinates.
  await expect(placeName(page)).toHaveText(/^48\.8\d{3}° N, 2\.3\d{3}° E$/);
  await expect(page).toHaveURL(/lat=48\.8(?!5660)\d{4}/);
  await expect(page).toHaveURL(/lon=2\.3(?!5220)\d{4}/);
  await expect(page).not.toHaveURL(/place=/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  expect(lookups()).toBe(1);
  // The map stays where the user put it: the marker sits where they clicked.
  const marker = await centreOf(map.getByRole('img', { name: 'Observer' }));
  expect(Math.hypot(marker.x - (box.x + target.x), marker.y - (box.y + target.y))).toBeLessThan(3);
});

test('dragging the observer marker moves the observer on drop', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  const marker = map.getByRole('img', { name: 'Observer' });
  await expect(marker).toBeVisible();
  const from = await centreOf(marker);
  const lookups = countElevationLookups(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y + 40, { steps: 8 });
  await page.mouse.up();
  // South-west of Paris.
  await expect(page).toHaveURL(/lat=48\.8[0-5]\d{3}/);
  await expect(page).toHaveURL(/lon=2\.3[0-4]\d{3}/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  // The drop is not also taken as a map click.
  expect(lookups()).toBe(1);
});

test('a place found by search recentres the map on it', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  // Upper right of the free map: clear of the card (left) and the verdict (top).
  await canvas.click({ position: { x: box.width / 2 + 220, y: box.height / 2 - 130 } });
  await expect(page).not.toHaveURL(/place=/);
  expect(await markerOffsetFromCentre(page)).toBeGreaterThan(100);

  const panel = await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await expect(placeName(page)).toHaveText('Paris, Île-de-France Region, France');
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
  await page.keyboard.press('Escape');

  // Pan away by dragging the map, then pick the same place again: it recentres once more.
  const panFrom = await centreOf(canvas);
  await page.mouse.move(panFrom.x + 200, panFrom.y - 120);
  await page.mouse.down();
  await page.mouse.move(panFrom.x + 350, panFrom.y - 20, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => markerOffsetFromCentre(page)).toBeGreaterThan(100);
  await openPill(page, 'Place');
  await panel.getByRole('searchbox', { name: 'Find a place' }).fill('Paris');
  await panel.getByRole('button', { name: 'Search' }).click();
  await panel.getByRole('button', { name: /^Paris\s+Île-de-France Region, France$/ }).click();
  await expect.poll(() => markerOffsetFromCentre(page), { timeout: 5_000 }).toBeLessThan(3);
});

test('one click moves the observer once; clicking the observer itself changes nothing', async ({
  page,
}) => {
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  const marker = map.getByRole('img', { name: 'Observer' });
  await expect(marker).toBeVisible();
  const lookups = countElevationLookups(page);

  await marker.click();
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/place=Paris/);
  expect(lookups()).toBe(0);

  const canvas = map.locator('canvas');
  const box = await boxOf(canvas);
  await canvas.click({ position: { x: box.width / 2 + 120, y: box.height / 2 + 60 } });
  await expect(page).not.toHaveURL(/place=/);
  await expect(page).toHaveURL(new RegExp(`elev=${ELEVATION_M}`));
  expect(lookups()).toBe(1);
});

/** Pixels from a point on the screen to the place: a zoom step round that point doubles it. */
const awayFrom = async (page: Page, at: { x: number; y: number }) => {
  const marker = await boxOf(mapRegion(page).getByRole('img', { name: 'Observer' }));
  return Math.hypot(marker.x + marker.width / 2 - at.x, marker.y + marker.height / 2 - at.y);
};

test('a double-click zooms in and leaves the place alone', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const canvas = mapRegion(page).locator('canvas');
  await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
  const lookups = countElevationLookups(page);
  const box = await boxOf(canvas);
  const at = { x: box.x + box.width / 2 + 60, y: box.y + box.height / 2 + 60 };
  const before = await awayFrom(page, at);

  await page.mouse.dblclick(at.x, at.y);
  await expect.poll(async () => (await awayFrom(page, at)) / before).toBeCloseTo(2, 1);
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/place=Paris/);
  expect(lookups()).toBe(0);
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a double tap zooms in, one tap moves the place', async ({ page }) => {
    await page.goto(PARIS_EVENING);
    const canvas = mapRegion(page).locator('canvas');
    await expect(mapRegion(page).getByRole('img', { name: 'Observer' })).toBeVisible();
    const box = await boxOf(canvas);
    const at = { x: box.x + box.width / 2 - 100, y: box.y + box.height / 2 + 140 };
    const before = await awayFrom(page, at);

    await page.touchscreen.tap(at.x, at.y);
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(async () => (await awayFrom(page, at)) / before).toBeCloseTo(2, 1);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/place=Paris/);

    await page.touchscreen.tap(at.x, at.y);
    await expect(page).not.toHaveURL(/place=/);
  });
});

test('a map tile that fails to load gives a notice, not the whole-map failure', async ({
  page,
  allowConsoleError,
}) => {
  allowConsoleError('Failed to load resource');
  const tiles = 'https://tiles.openfreemap.org/broken';
  await page.route(`${tiles}/**`, (route) => route.fulfill({ status: 500 }));
  await page.route(MAP_STYLE_URL, (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        version: 8,
        sources: { land: { type: 'vector', tiles: [`${tiles}/{z}/{x}/{y}.pbf`], maxzoom: 14 } },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#151a24' } },
          { id: 'land', type: 'fill', source: 'land', 'source-layer': 'land' },
        ],
      }),
    }),
  );
  await page.goto(PARIS_EVENING);
  const map = mapRegion(page);
  await expect(map.getByText("Part of the map couldn't be loaded.")).toBeVisible();
  await expect(map.getByRole('img', { name: 'Observer' })).toBeVisible();
  await expect(map.getByText("The map couldn't be loaded. Everything else works.")).toHaveCount(0);
});

test('a map that cannot load says so, and the pills and the card still work', async ({
  page,
  allowConsoleError,
}) => {
  // The browser logs the failed style request itself; the app shows the message instead.
  allowConsoleError('Failed to load resource');
  await page.route(MAP_STYLE_URL, (route) => route.fulfill({ status: 500 }));
  await page.goto(PARIS_EVENING);
  await expect(
    mapRegion(page).getByText("The map couldn't be loaded. Everything else works."),
  ).toBeVisible();
  await expect(placeName(page)).toHaveText('Paris');
  await expect(page.getByTestId('moon-glance')).toContainText('In the east');
  const time = await openPill(page, 'Time');
  await time.getByRole('slider', { name: 'Time on the timeline' }).focus();
  await page.keyboard.press('End');
  await expect(page).toHaveURL(/t=2026-12-23T22%3A59%3A00Z/);
});

// Nice, late evening: the Moon in the east, tomorrow's moonrise close to it on the map.
const NICE_EVENING = '/?lat=43.7102&lon=7.262&elev=10&place=Nice&t=2026-12-26T22:30:00Z';

/** The names of the things on the map that cover each other, or are cut by the screen's edge. */
async function crowded(page: Page): Promise<string[]> {
  const map = mapRegion(page);
  const things: [string, Locator][] = [
    ['Moonrise', map.getByText(/^Moonrise /)],
    ['Moonset', map.getByText(/^Moonset /)],
    ['Moon', map.getByRole('img', { name: /^Moon: Moon/ })],
    ['place', map.getByRole('img', { name: 'Observer' })],
    ['north', map.getByRole('img', { name: 'North is up' })],
    ...['Zoom in', 'Zoom out', 'Use my location', 'Move the Moon', 'Use the compass'].map(
      (name): [string, Locator] => [name, map.getByRole('button', { name })],
    ),
  ];
  const arrow = page.locator('[data-map-arrow]');
  if ((await arrow.count()) > 0) things.push(['arrow', arrow]);
  const card = moonCard(page);
  if (await card.isVisible()) things.push(['card', card]);
  // A label without room waits unseen.
  const seen = (await Promise.all(things.map(([, thing]) => thing.isVisible()))).flatMap(
    (visible, i) => (visible ? [things[i]] : []),
  );
  const boxes = await Promise.all(
    seen.map(async (thing) => {
      // Null for one that has just made way.
      const box = await thing?.[1].boundingBox();
      return thing && box ? { name: thing[0], ...box } : null;
    }),
  );
  const { width = 0 } = page.viewportSize() ?? {};
  const labels = ['Moonrise', 'Moonset', 'Moon', 'arrow'];
  return boxes.flatMap((a, i) => {
    if (!a) return [];
    const cut = labels.includes(a.name) && (a.x < 0 || a.x + a.width > width);
    const over = boxes
      .slice(0, i)
      .filter(
        (b) =>
          b &&
          labels.some((name) => name === a.name || name === b.name) &&
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      );
    return [...(cut ? [`${a.name} is cut`] : []), ...over.map((b) => `${a.name} on ${b?.name}`)];
  });
}

for (const [name, width, height] of [
  ['a phone', 390, 844],
  ['a small phone', 320, 568],
  ['a phone on its side', 844, 390],
] as const) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test('the Moon and its labels are clear of each other and of the buttons', async ({ page }) => {
      await page.goto(NICE_EVENING);
      const map = mapRegion(page);
      await expect(map.getByText('Moonset Sun 10:40', { exact: true })).toBeVisible();
      // On the smallest screens there is no room for both, and the card names them anyway.
      if (width >= 390) {
        await expect(map.getByText('Moonrise Sun 21:26', { exact: true })).toBeVisible();
      }
      await expect.poll(() => crowded(page)).toEqual([]);
      // The card takes most of the map: the place and the Moon stay in what is left.
      await openMoonInfo(page);
      await expect.poll(() => crowded(page)).toEqual([]);
      await expect(map.getByRole('img', { name: /^Moon: Moon/ })).toBeInViewport({ ratio: 1 });
      await expect(map.getByRole('img', { name: 'Observer' })).toBeInViewport({ ratio: 1 });
      // All day long.
      const time = await openPill(page, 'Time');
      const slider = time.getByRole('slider', { name: 'Time on the timeline' });
      for (const share of [0.05, 0.3, 0.55, 0.8]) {
        await slider.fill(String(Math.round(1440 * share)));
        await expect.poll(() => crowded(page), `at ${String(share)} of the day`).toEqual([]);
      }
    });

    test('the labels make way for the arrow to a summit', async ({ page }) => {
      await page.goto('/?lat=43.7102&lon=7.262&elev=10&place=Nice&t=2026-12-26T15:00:00Z');
      await expect(page.locator('[data-map-arrow]')).toBeVisible({ timeout: 10_000 });
      await expect.poll(() => crowded(page)).toEqual([]);
      await openMoonInfo(page);
      await expect.poll(() => crowded(page)).toEqual([]);
    });

    test('a place off the middle comes along when a card would hide it', async ({ page }) => {
      await page.goto(NICE_EVENING);
      const map = mapRegion(page);
      const place = map.getByRole('img', { name: 'Observer' });
      await expect(place).toBeVisible();
      // Towards the bottom of the screen, or its left when the card stands there.
      const [x, y] = width > height ? [90, 200] : [width / 2, height - 130];
      await map.locator('canvas').tap({ position: { x, y } });
      await expect(pill(page, 'Place')).not.toContainText('Nice');
      await openMoonInfo(page);
      await expect.poll(() => crowded(page)).toEqual([]);
      await expect(place).toBeInViewport({ ratio: 1 });
    });
  });
}

test('the Moon sits on its line: exactly in its direction from the place', async ({ page }) => {
  await page.goto(NICE_EVENING);
  const map = mapRegion(page);
  // Its azimuth is in its name: "Moon: Moon 100.0° E, …".
  const moon = map.getByRole('img', { name: /^Moon: Moon 100\.0° E/ });
  await expect(moon).toBeVisible();
  await expect
    .poll(async () => {
      const [at, place] = await Promise.all([
        centreOf(moon),
        centreOf(map.getByRole('img', { name: 'Observer' })),
      ]);
      return (Math.atan2(at.x - place.x, place.y - at.y) * 180) / Math.PI;
    })
    .toBeCloseTo(100, 0);
});

test('after a jump in time the Moon glides to its new direction', async ({ page }) => {
  await page.goto(NICE_EVENING);
  const moon = mapRegion(page).getByRole('img', { name: /^Moon: Moon/ });
  await expect(moon).toBeVisible();
  const time = await openPill(page, 'Time');
  await time.getByRole('radio', { name: '6 hours' }).check({ force: true });
  await expect.poll(() => crowded(page)).toEqual([]);
  // Where the Moon is on every frame of the next 700 ms, from the press on.
  const track = await page.evaluate<{ ms: number; x: number; y: number }[]>(`new Promise((done) => {
    const moon = document.querySelector('[aria-label^="Moon: Moon"]');
    const seen = []; const start = performance.now();
    document.querySelector('[aria-label="Next 6 hours"]').click();
    const look = () => {
      const { x, y } = moon.getBoundingClientRect(); const ms = performance.now() - start;
      seen.push({ ms, x, y });
      if (ms < 700) requestAnimationFrame(look); else done(seen);
    };
    requestAnimationFrame(look);
  })`);
  const [first, last] = [track[0], track.at(-1)];
  if (!first || !last) throw new Error('no frames');
  const far = Math.hypot(last.x - first.x, last.y - first.y);
  expect(far).toBeGreaterThan(60);
  const toGo = track.map(({ ms, x, y }) => ({ ms, px: Math.hypot(last.x - x, last.y - y) }));
  // Seen on its way (a busy test machine draws few frames), and there in under half a second.
  expect(toGo.filter(({ px }) => px > 2 && px < far - 2).length).toBeGreaterThan(1);
  expect(toGo.find(({ px }) => px <= 1)?.ms).toBeLessThan(500);
});

test('with reduced motion the Moon jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(NICE_EVENING);
  const moon = mapRegion(page).getByRole('img', { name: /^Moon: Moon/ });
  await expect(moon).toBeVisible();
  const time = await openPill(page, 'Time');
  await expect.poll(() => crowded(page)).toEqual([]);
  const before = await boxOf(moon);
  await time.getByRole('button', { name: 'Next day' }).click();
  await expect.poll(async () => Math.abs((await boxOf(moon)).x - before.x)).toBeGreaterThan(1);
  const there = await boxOf(moon);
  await page.waitForTimeout(300);
  expect(await boxOf(moon)).toEqual(there);
});

test('across the 180° meridian the Moon and the labels stay with the place', async ({ page }) => {
  await page.goto('/?lat=-17&lon=179.99&elev=0&place=Fiji&t=2026-12-23T08:00:00Z');
  const map = mapRegion(page);
  await expect(map.getByText(/^Moonrise /)).toBeVisible();
  const box = await boxOf(map.locator('canvas'));
  const from = { x: box.x + box.width * 0.7, y: box.y + box.height * 0.75 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 100, from.y, { steps: 5 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(() => crowded(page)).toEqual([]);
  await expect(map.getByText(/^Moonrise /)).toBeVisible();
  await expect(map.getByText(/^Moonset /)).toBeVisible();
});

test('at the South Pole the Moon and its line are drawn from the edge of the map', async ({
  page,
}) => {
  // The Moon in the north of the map there: up the 0° meridian.
  await page.goto('/?lat=-90&lon=0&elev=2835&place=South%20Pole&t=2026-12-23T00:00:00Z');
  const map = mapRegion(page);
  const moon = await boxOf(map.getByRole('img', { name: /^Moon: Moon/ }));
  const place = await boxOf(map.getByRole('img', { name: 'Observer' }));
  const apart = Math.hypot(
    moon.x + moon.width / 2 - place.x - place.width / 2,
    moon.y + moon.height / 2 - place.y - place.height / 2,
  );
  expect(apart).toBeGreaterThan(30);
});

/** Remembered choices, as Settings writes them. */
const remember = (page: Page, key: string, value: string) =>
  page.addInitScript(`localStorage.setItem('moon-map:${key}', '${value}')`);

test('the Moon makes way for the verdict when it is switched on', async ({ page }) => {
  await remember(page, 'verdict', 'off');
  await page.setViewportSize({ width: 1024, height: 600 });
  // The Moon due north, below the horizon: straight above the place on the map.
  await page.goto(`/?${PARIS}&t=2026-12-23T11:25:00Z`);
  const map = mapRegion(page);
  const place = map.getByRole('img', { name: 'Observer' });
  await expect(place).toBeVisible();
  const { x, y } = await centreOf(place);
  await page.mouse.move(x + 60, y + 60);
  await page.mouse.down();
  await page.mouse.move(x + 60, 60 + 190, { steps: 5 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  const moon = map.getByRole('img', { name: /^Moon: Moon/ });
  await expect.poll(async () => (await centreOf(moon)).y).toBeLessThan(110);

  const settings = await openSettings(page);
  await settings.getByRole('switch', { name: 'Viewing verdict' }).check();
  const verdict = await boxOf(page.locator('[data-arrow-moves="down"]'));
  await expect.poll(async () => (await boxOf(moon)).y).toBeGreaterThan(verdict.y + verdict.height);
});

test.describe('once the summit arrow is gone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the labels take back its room', async ({ page }) => {
    // A time when the arrow stands where the Moonrise label would be.
    const nice = '/?lat=43.7102&lon=7.262&elev=10&place=Nice&t=2026-12-26T17:00:00Z';
    const label = mapRegion(page).getByText(/^Moonrise /);
    await page.goto(nice);
    await expect(page.locator('[data-map-arrow]')).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => crowded(page)).toEqual([]);
    const beside = await boxOf(label);
    const settings = await openSettings(page);
    await settings.getByRole('switch', { name: 'Alps alignments' }).uncheck();
    await expect(page.locator('[data-map-arrow]')).toHaveCount(0);
    await expect.poll(() => boxOf(label)).not.toEqual(beside);
    await page.waitForTimeout(500); // It slides to its new spot.
    const free = await boxOf(label);
    // Where it is when there never was an arrow.
    await page.reload();
    await expect(label).toBeVisible();
    await expect.poll(() => boxOf(label)).toEqual(free);
  });
});

test('Escape on a button’s tip closes the tip, not the moving of the Moon', async ({ page }) => {
  await page.goto(PARIS_EVENING);
  const toggle = page.getByRole('button', { name: 'Move the Moon' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.focus();
  await page.keyboard.press('Shift+Tab');
  // The tip only shows the button's name: hidden from screen readers, so found by its text.
  const tip = page.locator('[popover]:popover-open');
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});
