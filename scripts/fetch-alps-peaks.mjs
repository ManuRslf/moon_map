// @ts-check
/**
 * Regenerates the Alpine summits shipped with the app (src/features/alps/alpsPeaks.json):
 * every OpenStreetMap `natural=peak` with a name and a height inside an outline of the Alps; and
 * alpsCells.json, the highest summit per 1° cell, which tells a place out of range without them.
 *
 *   pnpm data:alps-peaks
 *
 * Network access to the Overpass API is required. Run by hand only; the output is committed
 * (with the query that produced it) so the app never queries Overpass itself.
 * Data © OpenStreetMap contributors, ODbL.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const API = 'https://overpass-api.de/api/interpreter';
const OUT = new URL('../src/features/alps/alpsPeaks.json', import.meta.url);
const CELLS_OUT = new URL('../src/features/alps/alpsCells.json', import.meta.url);

/**
 * The Alps, roughly the Alpine Convention's perimeter (latitude, longitude), clockwise from the
 * Provence foothills. Generous at the edges: a few foothill summits in are harmless.
 */
const OUTLINE = [
  [43.75, 5.7],
  [44.4, 5.2],
  [45.0, 5.3],
  [45.6, 5.75],
  [46.15, 6.15],
  [46.45, 6.85],
  [46.75, 7.3],
  [46.95, 8.0],
  [47.25, 8.8],
  [47.5, 9.6],
  [47.7, 10.5],
  [47.75, 12.0],
  [47.95, 13.0],
  [48.0, 14.5],
  [48.2, 16.1],
  [47.7, 16.25],
  [47.0, 15.9],
  [46.4, 15.7],
  [46.1, 14.9],
  [45.85, 13.9],
  [46.15, 13.0],
  [45.85, 12.2],
  [45.65, 11.2],
  [45.6, 10.2],
  [45.7, 9.3],
  [45.7, 8.5],
  [45.45, 7.8],
  [45.0, 7.3],
  [44.45, 7.5],
  [44.15, 8.0],
  [43.85, 7.9],
  [43.75, 7.45],
  [43.6, 7.0],
  [43.6, 6.6],
];

const QUERY = `[out:json][timeout:180];
node["natural"="peak"]["name"]["ele"](poly:"${OUTLINE.map(([lat, lon]) => `${lat} ${lon}`).join(' ')}");
out body;`;

/** Heights above Mont Blanc's (with room for survey differences) are typos. */
const MAX_HEIGHT_M = 4900;

/**
 * OSM `ele` as whole metres, or null: plain numbers, an optional trailing "m", spaces between
 * digits and a decimal comma are accepted; anything else (feet, ranges, notes) is dropped.
 * @param {string} raw
 */
function parseHeight(raw) {
  const text = raw
    .trim()
    .replace(/\s*m$/i, '')
    .replace(/(\d)[\s\u00a0](?=\d{3}\b)/g, '$1')
    .replace(/^(-?\d+),(\d+)$/, '$1.$2');
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const height = Math.round(Number(text));
  return height >= 0 && height <= MAX_HEIGHT_M ? height : null;
}

const response = await fetch(API, {
  method: 'POST',
  headers: {
    'User-Agent': 'moon-map-data-script',
    Accept: 'application/json',
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: new URLSearchParams({ data: QUERY }).toString(),
});
if (!response.ok) {
  throw new Error(`Overpass answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
}
const body =
  /** @type {{ elements: { lat: number; lon: number; tags: Record<string, string> }[] }} */ (
    await response.json()
  );

let dropped = 0;
/** @type {{ name: string; lat: number; lon: number; heightM: number }[]} */
const peaks = [];
for (const { lat, lon, tags } of body.elements) {
  const heightM = parseHeight(tags.ele ?? '');
  const name = (tags.name ?? '').replace(/\s+/g, ' ').trim();
  if (heightM === null || name === '') {
    dropped += 1;
    continue;
  }
  peaks.push({ name, lat: Math.round(lat * 1e4), lon: Math.round(lon * 1e4), heightM });
}
// South to north: latitudes then change by small steps, which compress well.
peaks.sort((a, b) => a.lat - b.lat || a.lon - b.lon);

/**
 * Columns, not rows: names joined by newlines, latitudes as differences from the previous one,
 * coordinates in 1/10 000 degree (about 10 m, finer than the 30 m terrain). A summit's id is its
 * index in this file.
 */
const file = {
  query: QUERY,
  fetchedAt: new Date().toISOString(),
  attribution: '© OpenStreetMap contributors (ODbL)',
  count: peaks.length,
  names: peaks.map((p) => p.name).join('\n'),
  latitudeE4Deltas: peaks.map((p, k) => p.lat - (k === 0 ? 0 : (peaks[k - 1]?.lat ?? 0))),
  longitudeE4: peaks.map((p) => p.lon),
  heightM: peaks.map((p) => p.heightM),
};
const json = `${JSON.stringify(file)}\n`;
await writeFile(OUT, json);
console.log(
  `${peaks.length} summits (${dropped} dropped: unreadable height) → ${fileURLToPath(OUT)}\n` +
    `${(json.length / 1024).toFixed(0)} KB, ${(gzipSync(json).length / 1024).toFixed(0)} KB gzip`,
);

/** The highest summit per 1° cell, as [south, west, height] rows, south to north. */
/** @type {Map<string, { south: number; west: number; heightM: number }>} */
const cells = new Map();
for (const p of peaks) {
  const south = Math.floor(p.lat / 1e4);
  const west = Math.floor(p.lon / 1e4);
  const key = `${String(south)},${String(west)}`;
  const cell = cells.get(key);
  if (!cell || cell.heightM < p.heightM) cells.set(key, { south, west, heightM: p.heightM });
}
const cellRows = [...cells.values()]
  .sort((a, b) => a.south - b.south || a.west - b.west)
  .map((c) => [c.south, c.west, c.heightM]);
await writeFile(CELLS_OUT, `${JSON.stringify(cellRows)}\n`);
console.log(`${cellRows.length} cells → ${fileURLToPath(CELLS_OUT)}`);
