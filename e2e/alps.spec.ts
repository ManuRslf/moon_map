import type { Page } from '@playwright/test';
import {
  boxOf,
  closeCard,
  credits,
  expect,
  moreInfo,
  openSettings,
  PARIS,
  placePill,
  showMore,
  tape,
  test,
} from './support';

const GENEVA = 'lat=46.2096&lon=6.1503&elev=375';
// Moments of Sun 15 March 2026 from Geneva, found with the core (moonTrack + closestApproach over
// every summit placed by placeSummits; the stubbed terrain is flat, so nothing is hidden):
/** The Moon passes 0.08° from Mont Blanc, the nearest summit to it. */
const MONT_BLANC_AT = '2026-03-15T04:50:00Z';
/** The nearest summit to the Moon is Grand Bargy, 1.64° away: around it, but not close. */
const BARGY_AT = '2026-03-15T04:59:00Z';
/** Before the Moon rises: no summit near it yet, the day's best still to come. */
const BEFORE_AT = '2026-03-15T00:30:00Z';
/** The Moon has passed them all: no summit within 18° of it. */
const AFTER_AT = '2026-03-15T09:01:00Z';

const legend = (page: Page) => page.getByRole('list', { name: 'Map legend' });
const arrow = (page: Page) => page.getByRole('button', { name: /, lines up at \d\d:\d\d/ });
/** What the arrow says to a screen reader: the summit's full name and when it lines up. */
async function summitOf(page: Page) {
  const label = (await arrow(page).getAttribute('aria-label')) ?? '';
  const match = /^(.+), [\d\s,.]+m, lines up at (\d\d):(\d\d)/.exec(label);
  if (!match) throw new Error(`Unexpected arrow label: ${label}`);
  const [, name = '', hours = '', minutes = ''] = match;
  return { name, hours, minutes };
}
const HEAT_LINE = 'Summits near the Moon’s path today';
/** The summits and the worker are computed lazily: allow for the first visit. */
const READY = { timeout: 20_000 };

test('around Mont Blanc from Geneva: the key names it and the heat is on', async ({
  page,
  terrain,
}) => {
  await page.goto(`/?${GENEVA}&t=${MONT_BLANC_AT}`);
  await showMore(page);
  await expect(legend(page)).toContainText(HEAT_LINE, READY);
  await expect(legend(page)).toContainText('Moon by Mont Blanc / Monte Bianco now');
  await closeCard(page);
  await credits(page).getByRole('button', { name: 'All credits' }).click();
  await expect(credits(page)).toContainText('Summits © OpenStreetMap contributors (ODbL)');
  await expect(credits(page)).toContainText(
    'SRTM terrain data courtesy of the U.S. Geological Survey',
  );
  expect(terrain.requests.length).toBeGreaterThan(0);
});

test("the arrow points to the day's best summit and its tap goes there", async ({ page }) => {
  await page.goto(`/?${GENEVA}&t=${BEFORE_AT}`);
  await expect(arrow(page)).toBeVisible(READY);
  const { name, hours, minutes } = await summitOf(page);
  // On screen: the name in one language and the time, nothing else.
  const [short = ''] = name.split(' / ');
  await expect(arrow(page)).toHaveText(`${short}${hours}:${minutes}`);
  await arrow(page).click();
  // Geneva in March is UTC+1: the label's local minute is the link's UTC minute plus one hour.
  const expected = new Date(`2026-03-15T${hours}:${minutes}:00+01:00`).toISOString();
  await expect
    .poll(() => new URL(page.url()).searchParams.get('t'))
    .toBe(expected.replace('.000Z', 'Z'));
  // Framed on the map now: no arrow points at it any more.
  await expect(page.getByRole('button', { name: `${name}, ` })).toHaveCount(0);
});

test('once the Moon has passed them all, no arrow points back at the past', async ({ page }) => {
  await page.goto(`/?${GENEVA}&t=${AFTER_AT}`);
  await showMore(page);
  await expect(legend(page)).toContainText(HEAT_LINE, READY);
  await closeCard(page);
  await page.waitForTimeout(300);
  await expect(arrow(page)).toHaveCount(0);
});

test('the switch turns it all off, remembered; no tile is fetched while off', async ({
  page,
  terrain,
}) => {
  await page.goto(`/?${GENEVA}&t=${MONT_BLANC_AT}`);
  await showMore(page);
  await expect(legend(page)).toContainText(HEAT_LINE, READY);
  await closeCard(page);
  const menu = await openSettings(page);
  await menu.getByRole('switch', { name: 'Alps alignments' }).click();
  await expect(credits(page)).not.toContainText('Summits ©');
  await expect(menu.getByRole('radio', { name: /Around/ })).toBeDisabled();
  await closeCard(page);
  await showMore(page);
  await expect(legend(page)).not.toContainText(HEAT_LINE);
  await expect(legend(page)).not.toContainText('Moon by');

  const fetched = terrain.requests.length;
  await page.reload();
  await showMore(page);
  await expect(legend(page)).toContainText('Moon now');
  await expect(legend(page)).not.toContainText('Finding summits');
  await closeCard(page);
  const reopened = await openSettings(page);
  await expect(reopened.getByRole('switch', { name: 'Alps alignments' })).not.toBeChecked();
  expect(terrain.requests).toHaveLength(fetched);
});

test('"How close" changes what counts as around, and fetches nothing', async ({
  page,
  terrain,
}) => {
  await page.goto(`/?${GENEVA}&t=${BARGY_AT}`);
  await showMore(page);
  await expect(legend(page)).toContainText('Moon by Grand Bargy now', READY);
  const fetched = terrain.requests.length;
  const choose = async (closeness: RegExp) => {
    await closeCard(page);
    const menu = await openSettings(page);
    await menu.getByRole('radio', { name: closeness }).check();
    await closeCard(page);
    await showMore(page);
  };
  await choose(/Close/);
  await expect(legend(page)).not.toContainText('Moon by');
  await expect(legend(page)).toContainText(HEAT_LINE);
  await choose(/Around/);
  await expect(legend(page)).toContainText('Moon by Grand Bargy now');
  expect(terrain.requests).toHaveLength(fetched);
});

test('Paris is out of range: no summits, no worker, no tile, no key line', async ({
  page,
  terrain,
}) => {
  const lazy: string[] = [];
  page.on('request', (request) => {
    if (/alps\.worker|alpsPeaks/.test(request.url())) lazy.push(request.url());
  });
  await page.goto(`/?${PARIS}`);
  await showMore(page);
  await expect(legend(page)).toContainText('Moon now');
  await expect(legend(page)).not.toContainText('Summits');
  await expect(legend(page)).not.toContainText('Finding summits');
  expect(terrain.requests).toEqual([]);
  expect(lazy).toEqual([]);
});

test('a failing tile shows the notice, never a partial heat map', async ({
  page,
  terrain,
  allowConsoleError,
}) => {
  allowConsoleError('Failed to load resource');
  terrain.fail(true);
  await page.goto(`/?${GENEVA}&t=${MONT_BLANC_AT}`);
  await expect(
    page.getByRole('status').filter({ hasText: "Mountain heights couldn't load" }),
  ).toContainText('Alps alignments are unavailable for now.', READY);
  await showMore(page);
  await expect(legend(page)).not.toContainText(HEAT_LINE);
  await expect(credits(page)).not.toContainText('Summits ©');
});

type Box = Awaited<ReturnType<typeof boxOf>>;
const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the arrow stays clear of the place, the date and time, More info and the buttons', async ({
    page,
  }) => {
    // Grenoble: the summit lies to the right, where the buttons are.
    await page.goto('/?lat=45.19&lon=5.72&elev=212&t=2026-12-21T08:00:00Z');
    await expect(arrow(page)).toBeVisible(READY);
    const a = await boxOf(arrow(page));
    const zoom = page.getByRole('button', { name: 'Zoom out' });
    const north = page.getByRole('img', { name: 'North is up' });
    for (const other of [placePill(page), tape(page, 'Date'), moreInfo(page), zoom, north]) {
      expect(apart(a, await boxOf(other))).toBe(true);
    }
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x + a.width).toBeLessThanOrEqual(390);
    // Small: under half the screen's width, one line high.
    expect(a.width).toBeLessThan(195);
    expect(a.height).toBeLessThanOrEqual(56);
  });

  test('a tap frames the summit: its name in full view, clear of the credits and More info', async ({
    page,
  }) => {
    await page.goto(`/?${GENEVA}&t=${BEFORE_AT}`);
    await expect(arrow(page)).toBeVisible(READY);
    const { name } = await summitOf(page);
    await arrow(page).click();
    const label = page.locator('.maplibregl-marker').filter({ hasText: name });
    // The frame animates in: judge where it settles.
    await expect
      .poll(
        async () => {
          const box = await boxOf(label);
          return (
            box.x >= 0 &&
            box.x + box.width <= 390 &&
            apart(box, await boxOf(credits(page))) &&
            apart(box, await boxOf(moreInfo(page)))
          );
        },
        { timeout: 5000 },
      )
      .toBe(true);
  });
});
