import { devices } from '@playwright/test';
import { moonPosition } from '../src/core/astro/moon';
import { magneticDeclinationDeg } from '../src/core/geo/declination';
import { expect, sendOrientation, test } from './support';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const AT = '2026-12-23T22:00:00Z';
const URL = `/?lat=${PARIS.latitude}&lon=${PARIS.longitude}&elev=35&place=Paris&t=${AT}&refr=1`;

/** The alpha that makes an upright phone's back point at a true azimuth. */
function alphaToward(trueAzimuthDeg: number): number {
  const declination = magneticDeclinationDeg(PARIS, new Date());
  return (((360 - trueAzimuthDeg + declination) % 360) + 360) % 360;
}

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
