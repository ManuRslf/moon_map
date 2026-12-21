// @ts-check
/**
 * How much the 3D view takes from Cesium ion each time it opens, at a few places: the free plan
 * streams 15 GB a month. Also reports anything the site's security policy blocks with real data.
 * Needs the production build with a Cesium ion token in .env (development starts the view twice):
 *
 *   pnpm build && pnpm preview
 *   node scripts/measure-3d.mjs [http://localhost:4173] [--shots docs/screenshots/M5]
 *
 * Each place opens in its own fresh browser context, so nothing comes from a cache. All open at once
 * to save time: the bytes don't depend on it, but the loading times are longer than one at a time.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

/** @type {[string, string, string][]} name, file name for a screenshot, link */
const PLACES = [
  [
    'Paris, night, Moon high',
    'paris-night',
    'lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T22:00:00Z',
  ],
  [
    'Paris, day, Moon down (level view)',
    'paris-day',
    'lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T12:00:00Z',
  ],
  [
    'Lyon, centre, Moon low',
    'lyon',
    'lat=45.7640&lon=4.8357&elev=170&place=Lyon&t=2026-12-23T16:30:00Z',
  ],
  [
    'Chamonix, mountain village',
    'chamonix',
    'lat=45.9237&lon=6.8694&elev=1035&place=Chamonix&t=2026-12-23T19:30:00Z',
  ],
];
const QUOTA_BYTES = 15e9;
const LOAD_TIMEOUT_MS = 120_000;
const CESIUM = /^https:\/\/([^/]+\.)?cesium\.com\//;

const args = process.argv.slice(2);
const shotsAt = args.indexOf('--shots');
const shots = shotsAt >= 0 ? args[shotsAt + 1] : undefined;
const base = (shotsAt >= 0 ? args.toSpliced(shotsAt, 2) : args)[0] ?? 'http://localhost:4173';
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();

/**
 * Opens one place in 3D, prints what it took and returns the bytes.
 * @param {[string, string, string]} place
 */
async function measure([name, file, link]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  /** @type {Promise<number>[]} */
  const sizes = [];
  page.on('requestfinished', (request) => {
    if (CESIUM.test(request.url())) sizes.push(request.sizes().then((s) => s.responseBodySize));
  });
  /** @type {string[]} */
  const blocked = [];
  page.on('console', (message) => {
    if (/Content Security Policy|Blocked by the security policy/.test(message.text())) {
      blocked.push(message.text().slice(0, 160));
    }
  });
  await page.addInitScript(
    `document.addEventListener('securitypolicyviolation', (e) =>
      console.error('Blocked by the security policy: ' + e.violatedDirective + ' ' + e.blockedURI));`,
  );
  const start = Date.now();
  await page.goto(`${base}/?${link}&refr=1&view=3d`);
  // Polled, not waitForFunction: that builds a function in the page, which the policy forbids.
  const status = page.getByTestId('view3d-status');
  let loaded = false;
  while (!loaded && Date.now() - start < LOAD_TIMEOUT_MS) {
    await page.waitForTimeout(250);
    loaded = (await status.count()) > 0 && (await status.textContent()) === '';
  }
  const seconds = (Date.now() - start) / 1000;
  await page.waitForTimeout(2000); // the last answers
  if (shots) await page.screenshot({ path: join(shots, `${file}.png`) });
  const bytes = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  const state = loaded
    ? `loaded in ${seconds.toFixed(0)} s`
    : `not loaded after ${seconds.toFixed(0)} s`;
  console.log(
    `${name}: ${(bytes / 1e6).toFixed(1)} MB in ${String(sizes.length)} answers, ${state}`,
  );
  for (const line of new Set(blocked)) console.log(`  blocked: ${line}`);
  await context.close();
  return bytes;
}

const totals = await Promise.all(PLACES.map(measure));
await browser.close();

const mean = totals.reduce((sum, bytes) => sum + bytes, 0) / totals.length;
console.log(
  `Mean ${(mean / 1e6).toFixed(1)} MB an opening: 15 GB a month is about ${Math.round(QUOTA_BYTES / mean).toLocaleString('en')} openings.`,
);
