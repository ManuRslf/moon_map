import { readFileSync } from 'node:fs';
import { expect, mapRegion, openSettings, PARIS, test } from './support';

const siteHeaders = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');

/** Every outside host the browser is allowed to contact, from the policy the site is served with. */
function allowedHosts(): string[] {
  const connect = /connect-src ([^;]+)/.exec(siteHeaders)?.[1] ?? '';
  return connect
    .split(' ')
    .filter((source) => source.startsWith('https://'))
    .map((source) => new URL(source).hostname);
}

test('the page comes with the security headers the host will send', async ({ page }) => {
  const response = await page.goto(`/?${PARIS}`);
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("default-src 'none'");
  // WebAssembly for the 3D view's model decoders is the one exception: it allows no JS eval.
  expect(headers['content-security-policy']?.replace(" 'wasm-unsafe-eval'", '')).not.toContain(
    'unsafe',
  );
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin');
});

test('the settings lead to the privacy page, which names every service the app contacts', async ({
  page,
}) => {
  await page.goto(`/?${PARIS}`);
  const settings = await openSettings(page);
  await settings.getByRole('link', { name: 'Privacy and terms' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeVisible();
  for (const name of ['Privacy', 'Terms of use', 'Legal notice', 'Credits']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  const hosts = allowedHosts();
  expect(hosts.length).toBeGreaterThan(3);
  const text = await page.getByRole('main').innerText();
  for (const host of hosts) expect(text).toContain(host);
  // Who is responsible for the site and how to reach them, from the first section.
  expect(text).toContain('Responsible for this site: Emmanuel Rasolofo');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'moonmap.contact@gmail.com' }).first(),
  ).toHaveAttribute('href', 'mailto:moonmap.contact@gmail.com');

  await page.getByRole('link', { name: 'Open Moon Map' }).click();
  await expect(mapRegion(page)).toBeVisible();
});

test('the notices of the open-source libraries are served with the app', async ({ page }) => {
  const response = await page.request.get('/licenses.txt');
  expect(response.ok()).toBe(true);
  const text = await response.text();
  for (const name of [
    'maplibre-gl',
    'react-dom',
    'astronomy-engine',
    'SIL OPEN FONT LICENSE',
    'Don Cross',
  ]) {
    expect(text).toContain(name);
  }
});

test('an unknown address says so, and leads home', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist');
  await expect(page.getByRole('link', { name: 'Open Moon Map' })).toHaveAttribute('href', '/');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the privacy page fits the screen', async ({ page }) => {
    await page.goto('/legal.html');
    const overflow = await page.evaluate<number>(
      'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    );
    expect(overflow).toBe(0);
  });
});
