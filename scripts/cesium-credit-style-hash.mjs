// @ts-check
/**
 * Prints the CSP hash of the one stylesheet Cesium adds to the page itself: the credit display
 * writes a <style> element (CreditDisplay.js, appendCss), which the site's `style-src 'self'`
 * blocks unless its hash is listed. Run after upgrading Cesium and put the result in
 * public/_headers; the 3D browser tests fail on any blocked style, so a stale hash shows there.
 *
 *   node scripts/cesium-credit-style-hash.mjs
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const cesium = dirname(require.resolve('cesium/package.json'));
const engine = dirname(
  createRequire(join(cesium, 'package.json')).resolve('@cesium/engine/package.json'),
);
const source = readFileSync(join(engine, 'Source/Scene/CreditDisplay.js'), 'utf8');

/**
 * The value of a `const name = "…";` or `const name = 100;` at the top of the file.
 * @param {string} name
 */
function constant(name) {
  const match = new RegExp(`^const ${name} = (?:"([^"]*)"|([\\d.]+));$`, 'm').exec(source);
  const value = match?.[1] ?? match?.[2];
  if (!value) throw new Error(`CreditDisplay.js has no constant ${name}: Cesium changed.`);
  return value;
}

const template = /const style = \/\*css\*\/ `([^`]*)`;/.exec(source)?.[1];
if (!template)
  throw new Error('CreditDisplay.js has no inline stylesheet any more: Cesium changed.');
const css = template.replace(/\$\{(\w+)\}/g, (_, /** @type {string} */ name) => constant(name));
const version = /"version":\s*"([^"]+)"/.exec(
  readFileSync(join(cesium, 'package.json'), 'utf8'),
)?.[1];
console.log(
  `Cesium ${version ?? '?'}: 'sha256-${createHash('sha256').update(css).digest('base64')}'`,
);
