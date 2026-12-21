import { cpSync, createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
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

const CESIUM_DIR = fileURLToPath(new URL('./node_modules/cesium/Build/Cesium/', import.meta.url));
const CESIUM_VERSION = (
  JSON.parse(
    readFileSync(new URL('./node_modules/cesium/package.json', import.meta.url), 'utf8'),
  ) as { version: string }
).version;
/** Where the site serves Cesium's own files. Versioned, so browsers may keep them for good. */
const CESIUM_BASE = `/cesium/${CESIUM_VERSION}/`;
/** The folders Cesium loads at run time from its base URL (web workers, decoders, images). */
const CESIUM_FOLDERS = ['Workers', 'ThirdParty', 'Assets', 'Widgets'];
const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.xml': 'application/xml',
};

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** Cesium's run-time files at CESIUM_BASE: served from node_modules in dev, copied at build. */
function cesiumStatic(): Plugin {
  let outDir = '';
  return {
    name: 'cesium-static',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      // The dev server is reachable from the Wi-Fi: answer only for files inside those folders.
      server.middlewares.use(CESIUM_BASE, (req, res, next) => {
        let file: string;
        try {
          file = resolve(
            CESIUM_DIR,
            `.${decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)}`,
          );
        } catch {
          next();
          return;
        }
        const folder = relative(CESIUM_DIR, file).split(sep)[0] ?? '';
        if (!CESIUM_FOLDERS.includes(folder) || !isFile(file)) {
          next();
          return;
        }
        res.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
    writeBundle() {
      for (const folder of CESIUM_FOLDERS) {
        cpSync(join(CESIUM_DIR, folder), join(outDir, CESIUM_BASE, folder), { recursive: true });
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  // `pnpm dev:phone`: https with a self-made certificate, because phones give the compass and
  // motion sensors only to secure pages. The browser warns once; that is expected.
  plugins: [react(), astronomyNotice(), cesiumStatic(), mode === 'phone' && basicSsl()],
  define: { __CESIUM_BASE__: JSON.stringify(CESIUM_BASE) },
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
