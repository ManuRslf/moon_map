import { readFileSync } from 'node:fs';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** What public/_headers sends with every file: the lines indented under its rule for all paths. */
function siteHeaders(): Record<string, string> {
  const lines = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n');
  const rule = lines.slice(lines.indexOf('/*') + 1);
  const end = rule.findIndex((line) => !line.startsWith(' '));
  return Object.fromEntries(
    rule.slice(0, end).map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  );
}

const LICENSES = 'licenses.txt';

/**
 * Vite lists the license file of every library in the bundle, but astronomy-engine has its notice
 * only at the top of its code: copied from there to its place in the list.
 */
function astronomyNotice(): Plugin {
  const heading = /^## astronomy-engine .*$/m;
  return {
    name: 'astronomy-notice',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const list = bundle[LICENSES];
        const code = readFileSync(
          new URL('./node_modules/astronomy-engine/esm/astronomy.js', import.meta.url),
          'utf8',
        );
        const notice = /MIT License\s+Copyright[\s\S]*?(?=\*\/)/.exec(code)?.[0];
        if (list?.type !== 'asset' || !heading.test(String(list.source)) || !notice) {
          this.error('The astronomy-engine notice could not be added to the license list.');
        }
        const text = notice.replace(/^ +/gm, '').trim();
        list.source = String(list.source).replace(heading, (line) => `${line}\n\n${text}`);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  // `pnpm dev:phone`: https with a self-made certificate, because phones give the compass only to
  // secure pages. The browser warns once; that is expected.
  plugins: [react(), astronomyNotice(), mode === 'phone' && basicSsl()],
  input: ['index.html', 'legal.html', '404.html'],
  // The licenses of the libraries in the bundle ask for their notices to travel with it.
  build: { license: { fileName: LICENSES } },
  // Reachable from other devices on the same Wi-Fi (an iPad): `pnpm dev` and `pnpm preview`
  // listen on every network interface, not only on this computer.
  server: { host: true },
  // Previews, and so the browser tests, run under the security headers of the real site.
  preview: { host: true, headers: siteHeaders() },
  // Module workers: the Alps worker loads the summits as a chunk of its own, which needs 'es'.
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/**/*.test.ts', 'src/core/**/fixtures/**'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
}));
