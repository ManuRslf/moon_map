import { devices, type Page } from '@playwright/test';
import { moonPosition } from '../src/core/astro/moon';
import { magneticDeclinationDeg } from '../src/core/geo/declination';
import {
  centreOf,
  crowded,
  expect,
  mapRegion,
  moonCard,
  openMoonInfo,
  sendOrientation,
  test,
} from './support';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const AT = '2026-12-23T22:00:00Z';
const URL = `/?lat=${PARIS.latitude}&lon=${PARIS.longitude}&elev=35&place=Paris&t=${AT}&refr=1`;

/** The alpha that makes an upright phone's back point at a true azimuth. */
function alphaToward(trueAzimuthDeg: number): number {
  const declination = magneticDeclinationDeg(PARIS, new Date());
  return (((360 - trueAzimuthDeg + declination) % 360) + 360) % 360;
}

const observer = (page: Page) => mapRegion(page).getByRole('img', { name: 'Observer' });

/** Where the Moon is drawn from the place: 0 straight up the screen, 90 to its right. */
async function moonOnScreen(page: Page): Promise<number> {
  const [moon, place] = await Promise.all([
    centreOf(mapRegion(page).getByRole('img', { name: /^Moon: Moon/ })),
    centreOf(observer(page)),
  ]);
  return (Math.atan2(moon.x - place.x, place.y - moon.y) * 180) / Math.PI;
}

/** How far that is from `deg`, the short way. */
const offBy = async (page: Page, deg: number) =>
  Math.abs((((((await moonOnScreen(page)) - deg + 540) % 360) + 360) % 360) - 180);

/** Where the beam points on the screen, from its tip through the middle of its far end. */
const beamOnScreen = (page: Page): Promise<number> =>
  page.evaluate(`(() => {
    const path = document.querySelector('[data-testid="compass-beam"] path');
    const toScreen = path.getScreenCTM();
    const at = (length) => path.getPointAtLength(length).matrixTransform(toScreen);
    const tip = at(0), end = at(path.getTotalLength() / 2);
    return (Math.atan2(end.x - tip.x, tip.y - end.y) * 180) / Math.PI;
  })()`);

test.describe('on a phone', () => {
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7'];
  // Chromium asks for these through DeviceOrientationEvent.requestPermission,
  // and Playwright refuses every permission it was not given. A phone's Chrome
  // allows the motion sensors by default.
  test.use({
    ...pixel,
    permissions: async ({ browserName }, use) => {
      await use(browserName === 'chromium' ? ['accelerometer', 'gyroscope', 'magnetometer'] : []);
    },
  });

  test('shows where the phone points, and says when it faces the Moon', async ({ page }) => {
    const moon = moonPosition(PARIS, new Date(AT), { refraction: true });
    await page.goto(URL);
    const button = page.getByRole('button', { name: 'Use the compass' });
    const status = page.getByTestId('compass-status');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(status).toHaveText('Turning on the compass…');

    await sendOrientation(page, alphaToward(moon.azimuthDeg));
    await expect(status).toHaveText('Facing the Moon');

    await sendOrientation(page, alphaToward(moon.azimuthDeg + 90));
    await expect(status).toHaveText(/^Pointing [NESW]{1,3}$/);

    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(status).toHaveText('');
  });

  test('the map turns with the phone: the Moon is up the screen when the phone faces it', async ({
    page,
  }) => {
    const { azimuthDeg } = moonPosition(PARIS, new Date(AT), { refraction: true });
    await page.goto(URL);
    const button = page.getByRole('button', { name: 'Use the compass' });
    await expect.poll(() => offBy(page, azimuthDeg)).toBeLessThan(1);
    await expect(page.getByRole('img', { name: 'North is up' })).toBeVisible();
    await button.click();

    await sendOrientation(page, alphaToward(azimuthDeg));
    await expect.poll(() => offBy(page, 0)).toBeLessThan(2);
    await expect.poll(async () => Math.abs(await beamOnScreen(page))).toBeLessThan(2);
    await expect(page.getByRole('img', { name: 'North is up' })).toHaveCount(0);
    await expect(page.getByTestId('compass-beam').locator('path')).toBeVisible();
    await expect.poll(() => crowded(page)).toEqual([]);

    // Turned to the right, the Moon is on the left; raised high, nothing flips over.
    await sendOrientation(page, alphaToward(azimuthDeg + 90));
    await expect.poll(() => offBy(page, -90)).toBeLessThan(2);
    await expect.poll(() => crowded(page)).toEqual([]);
    await sendOrientation(page, alphaToward(azimuthDeg + 90), 150);
    await page.waitForTimeout(600);
    expect(await offBy(page, -90)).toBeLessThan(2);

    await button.click();
    await expect.poll(() => offBy(page, azimuthDeg)).toBeLessThan(1);
    await expect(page.getByRole('img', { name: 'North is up' })).toBeVisible();
    await expect(page.getByTestId('compass-beam').locator('path')).toBeHidden();
  });

  test('a finger on the map goes first, then the map catches up', async ({ page }) => {
    const { azimuthDeg } = moonPosition(PARIS, new Date(AT), { refraction: true });
    await page.goto(URL);
    await page.getByRole('button', { name: 'Use the compass' }).click();
    await sendOrientation(page, alphaToward(azimuthDeg));
    await expect.poll(() => offBy(page, 0)).toBeLessThan(2);

    const finger = (type: string) =>
      page.evaluate(`document.querySelector('.maplibregl-canvas').dispatchEvent(
        new PointerEvent('${type}', { bubbles: true, pointerId: 7, pointerType: 'touch' }))`);
    await finger('pointerdown');
    await sendOrientation(page, alphaToward(azimuthDeg + 60));
    await page.waitForTimeout(600);
    expect(await offBy(page, 0)).toBeLessThan(2);
    // Only the beam goes along with the phone meanwhile.
    expect(Math.abs((await beamOnScreen(page)) - 60)).toBeLessThan(2);
    await finger('pointerup');
    await expect.poll(() => offBy(page, -60)).toBeLessThan(2);
    await expect.poll(async () => Math.abs(await beamOnScreen(page))).toBeLessThan(2);
  });

  test('a card that opens while the phone turns moves the place as on a still map', async ({
    page,
  }) => {
    await page.goto(URL);
    const height = async () => (await centreOf(observer(page))).y;
    await expect(observer(page)).toBeVisible();
    const alone = await height();
    await openMoonInfo(page);
    await expect.poll(height).toBeLessThan(alone - 40);
    await page.waitForTimeout(400);
    const withCard = await height();

    await page.goto(URL);
    await page.getByRole('button', { name: 'Use the compass' }).click();
    await sendOrientation(page, 0);
    await expect(page.getByTestId('compass-status')).toHaveText(/^Pointing|^Facing/);
    // Never still, 4° at a time.
    await page.evaluate(`(() => {
      const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
      let alpha = 0;
      setInterval(() => {
        alpha = (alpha + 4) % 360;
        window.dispatchEvent(Object.assign(new Event(type), { alpha, beta: 90, gamma: 0, absolute: true,
          webkitCompassHeading: 360 - alpha, webkitCompassAccuracy: 10 }));
      }, 50);
    })()`);
    await openMoonInfo(page);
    await expect(moonCard(page)).toBeVisible();
    await expect.poll(async () => Math.abs((await height()) - withCard)).toBeLessThan(3);
  });

  test('keeps the screen on while it points, and lets go after', async ({ page }) => {
    // Headless Chromium has no screen to keep on: a stand-in that only takes notes, and that
    // lets go when the page is hidden, as browsers do.
    await page.addInitScript(`(() => {
      const held = new Set();
      let asked = 0;
      window.screenLock = {
        read: () => ({ asked, held: held.size }),
        hidden: () => held.clear(),
      };
      const request = async () => {
        const lock = { release: async () => void held.delete(lock) };
        asked += 1;
        held.add(lock);
        return lock;
      };
      Object.defineProperty(navigator, 'wakeLock', { value: { request } });
    })()`);
    const lock = () => page.evaluate<{ asked: number; held: number }>('window.screenLock.read()');
    await page.goto(URL);
    const button = page.getByRole('button', { name: 'Use the compass' });
    await button.click();
    await sendOrientation(page, 0);
    await expect.poll(lock).toEqual({ asked: 1, held: 1 });
    await sendOrientation(page, 90);
    await expect(page.getByTestId('compass-status')).toHaveText(/^Pointing|^Facing/);
    expect((await lock()).asked).toBe(1);

    // Back from another app: asked for again.
    await page.evaluate(`window.screenLock.hidden();
      document.dispatchEvent(new Event('visibilitychange'));`);
    await expect.poll(lock).toEqual({ asked: 2, held: 1 });

    await button.click();
    await expect.poll(lock).toEqual({ asked: 2, held: 0 });
  });

  test('says so when the device has no compass', async ({ page }) => {
    await page.goto(URL);
    await page.getByRole('button', { name: 'Use the compass' }).click();
    await expect(page.getByTestId('compass-status')).toHaveText('This device has no compass', {
      timeout: 5000,
    });
  });
});

test('a computer without a touch screen has no compass button', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use the compass' })).toHaveCount(0);
});
