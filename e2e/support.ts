import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

const photonParis = readFileSync(
  new URL('../src/providers/geocoding/fixtures/photon-paris.json', import.meta.url),
  'utf8',
);

/** Ground elevation (m) the stubbed Open-Meteo returns. */
export const ELEVATION_M = 36;

/** A shared link to Paris (Horizons fixture site). */
export const PARIS = 'lat=48.8566&lon=2.3522&elev=35&place=Paris';

/** Open-Meteo elevation endpoint (stubbed). */
export const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';

/** OpenFreeMap's style, as the map requests it. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

/** A background-only style: the map renders without tiles, glyphs or sprites. */
const stubStyle = JSON.stringify({
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#151a24' } }],
});

interface Fixtures {
  /**
   * Deterministic network: Photon and Open-Meteo answer from fixtures, the map style is a stub
   * and any other OpenFreeMap request fails the test (tests may re-route).
   */
  stubbedApis: undefined;
  /** Every test fails on console errors, except ones containing an allowed fragment. */
  allowConsoleError: (fragment: string) => void;
}

export const test = base.extend<Fixtures>({
  stubbedApis: [
    async ({ page }, use) => {
      await page.route('https://photon.komoot.io/**', (route) =>
        route.fulfill({ contentType: 'application/json', body: photonParis }),
      );
      await page.route(`${ELEVATION_URL}**`, (route) =>
        route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({ elevation: [ELEVATION_M] }),
        }),
      );
      const unexpectedTiles: string[] = [];
      await page.route('https://tiles.openfreemap.org/**', (route) => {
        unexpectedTiles.push(route.request().url());
        return route.fulfill({ status: 404 });
      });
      // Registered last, so it takes precedence for the style URL.
      await page.route(MAP_STYLE_URL, (route) =>
        route.fulfill({ contentType: 'application/json', body: stubStyle }),
      );
      await use(undefined);
      expect(unexpectedTiles, 'unstubbed OpenFreeMap requests').toEqual([]);
    },
    { auto: true },
  ],
  allowConsoleError: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use((fragment) => allowed.push(fragment));
      expect(errors.filter((e) => !allowed.some((fragment) => e.includes(fragment)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
