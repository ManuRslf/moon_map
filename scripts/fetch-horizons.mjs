// @ts-check
/**
 * Regenerates the JPL Horizons reference fixtures used by src/core/astro tests.
 *
 *   pnpm fixtures:horizons
 *
 * Network access to https://ssd.jpl.nasa.gov is required. Run by hand only; the output is
 * committed so tests stay offline and deterministic. See src/core/astro/fixtures/README.md.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const OUT_DIR = new URL('../src/core/astro/fixtures/', import.meta.url);
const PAUSE_MS = 1500;

/** @typedef {{ latitude: number; longitude: number; elevationM: number }} Site */

/** @type {Record<string, Site>} */
const SITES = {
  paris: { latitude: 48.8566, longitude: 2.3522, elevationM: 35 },
  sydney: { latitude: -33.8688, longitude: 151.2093, elevationM: 20 },
  quito: { latitude: -0.1807, longitude: -78.4678, elevationM: 2850 },
  'mauna-kea': { latitude: 19.8207, longitude: -155.4681, elevationM: 4205 },
  tromso: { latitude: 69.6492, longitude: 18.9553, elevationM: 10 },
  tokyo: { latitude: 35.6762, longitude: 139.6503, elevationM: 40 },
  greenwich: { latitude: 51.4779, longitude: -0.0015, elevationM: 46 },
};

/**
 * Discrete UTC times per site (Horizons TLIST, calendar format).
 * @type {{ site: string; times: string[] }[]}
 */
const POSITION_CASES = [
  {
    site: 'paris',
    times: [
      '2026-12-23 22:00:00',
      '2026-12-24 03:30:00',
      '2026-12-24 08:00:00',
      '2026-12-24 12:00:00',
      '2026-12-24 16:20:00',
    ],
  },
  {
    site: 'sydney',
    times: [
      '2027-03-10 06:00:00',
      '2027-03-10 12:00:00',
      '2027-03-10 15:00:00',
      '2027-03-10 18:00:00',
      '2027-03-10 23:00:00',
    ],
  },
  {
    site: 'quito',
    times: [
      '2026-06-15 02:00:00',
      '2026-06-15 08:00:00',
      '2026-06-15 14:00:00',
      '2026-06-15 20:00:00',
      '2026-06-15 23:30:00',
    ],
  },
  {
    site: 'mauna-kea',
    times: [
      '2027-08-01 04:00:00',
      '2027-08-01 08:00:00',
      '2027-08-01 12:00:00',
      '2027-08-01 16:00:00',
      '2027-08-01 20:00:00',
    ],
  },
  {
    site: 'tromso',
    times: [
      '2027-01-12 06:00:00',
      '2027-01-12 12:00:00',
      '2027-01-12 18:00:00',
      '2027-01-20 00:00:00',
      '2027-01-20 12:00:00',
    ],
  },
  {
    site: 'tokyo',
    times: [
      '2030-06-15 00:00:00',
      '2030-06-15 06:00:00',
      '2030-06-15 12:00:00',
      '2030-06-15 18:00:00',
    ],
  },
  {
    site: 'greenwich',
    times: [
      '2000-01-01 00:00:00',
      '2000-01-01 06:00:00',
      '2000-01-01 12:00:00',
      '2000-01-01 18:00:00',
    ],
  },
];

/**
 * UTC windows for rise/transit/set (Horizons RTS mode, geometric horizon + refraction).
 * @type {{ id: string; site: string; start: string; stop: string }[]}
 */
const RTS_CASES = [
  { id: 'paris', site: 'paris', start: '2026-12-23 00:00', stop: '2026-12-25 00:00' },
  { id: 'sydney', site: 'sydney', start: '2027-03-10 00:00', stop: '2027-03-12 00:00' },
  { id: 'quito', site: 'quito', start: '2026-06-15 00:00', stop: '2026-06-17 00:00' },
  { id: 'mauna-kea', site: 'mauna-kea', start: '2027-08-01 00:00', stop: '2027-08-03 00:00' },
  { id: 'tromso-low', site: 'tromso', start: '2027-01-11 00:00', stop: '2027-01-13 00:00' },
  { id: 'tromso-up', site: 'tromso', start: '2027-01-19 00:00', stop: '2027-01-21 00:00' },
  { id: 'tromso-down', site: 'tromso', start: '2027-01-04 00:00', stop: '2027-01-06 00:00' },
  { id: 'tokyo', site: 'tokyo', start: '2030-06-15 00:00', stop: '2030-06-17 00:00' },
  { id: 'greenwich', site: 'greenwich', start: '2000-01-01 00:00', stop: '2000-01-03 00:00' },
];

/** @type {Record<string, string>} */
const MONTHS = {
  Jan: '01',
  Feb: '02',
  Mar: '03',
  Apr: '04',
  May: '05',
  Jun: '06',
  Jul: '07',
  Aug: '08',
  Sep: '09',
  Oct: '10',
  Nov: '11',
  Dec: '12',
};

/**
 * @param {Site} site
 * @returns {Record<string, string>}
 */
function siteParams(site) {
  return {
    CENTER: 'coord@399',
    COORD_TYPE: 'GEODETIC',
    // East longitude (deg), latitude (deg), altitude (km).
    SITE_COORD: `${site.longitude},${site.latitude},${site.elevationM / 1000}`,
  };
}

/**
 * @param {Record<string, string>} params
 * @returns {string}
 */
function buildUrl(params) {
  const search = new URLSearchParams({ format: 'json' });
  const base = {
    COMMAND: '301',
    OBJ_DATA: 'NO',
    MAKE_EPHEM: 'YES',
    EPHEM_TYPE: 'OBSERVER',
    TIME_TYPE: 'UT',
    CSV_FORMAT: 'YES',
  };
  for (const [key, value] of Object.entries({ ...base, ...params })) {
    // TLIST is already a list of individually quoted values.
    search.set(key, key === 'TLIST' ? value : `'${value}'`);
  }
  return `${API}?${search.toString()}`;
}

/** @typedef {{ signature: { version: string; source: string }; result?: string; error?: string }} HorizonsResponse */

/**
 * @param {string} url
 * @returns {Promise<{ version: string; result: string }>}
 */
async function query(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const body = /** @type {HorizonsResponse} */ (await response.json());
  if (body.error) throw new Error(`Horizons error: ${body.error}`);
  if (!body.result?.includes('$$SOE')) throw new Error(`No ephemeris in response for ${url}`);
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  return { version: body.signature.version, result: body.result };
}

/**
 * Returns the CSV header cells and data rows between $$SOE and $$EOE.
 * @param {string} result
 * @returns {{ header: string[]; rows: string[][] }}
 */
function parseTable(result) {
  const lines = result.split('\n');
  const soe = lines.indexOf('$$SOE');
  const eoe = lines.indexOf('$$EOE');
  if (soe < 2 || eoe < soe) throw new Error('Malformed Horizons table');
  const split = (/** @type {string} */ line) => line.split(',').map((cell) => cell.trim());
  // The header is the last "Date__(UT)" line above $$SOE (a row of asterisks sits between).
  const headerLine = lines.slice(0, soe).findLast((line) => /^\s*Date__\(UT\)/.test(line));
  if (!headerLine) throw new Error('No table header found');
  const header = split(headerLine);
  const rows = lines.slice(soe + 1, eoe).map(split);
  return { header, rows };
}

/**
 * "2026-Dec-23 22:00:00.000" (UT) → "2026-12-23T22:00:00.000Z".
 * @param {string} horizonsDate
 * @returns {string}
 */
function toIso(horizonsDate) {
  const match = /^(\d{4})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2})(\.\d+)?$/.exec(horizonsDate);
  const month = match ? MONTHS[match[2] ?? ''] : undefined;
  if (!match || !month) throw new Error(`Unexpected Horizons date: ${horizonsDate}`);
  return `${match[1]}-${month}-${match[3]}T${match[4]}${match[5] ?? '.000'}Z`;
}

/**
 * @param {string | undefined} cell
 * @param {string} label
 * @returns {number}
 */
function num(cell, label) {
  const value = Number(cell);
  if (cell === undefined || cell === '' || !Number.isFinite(value)) {
    throw new Error(`Bad number for ${label}: ${String(cell)}`);
  }
  return value;
}

/**
 * @param {string[]} header
 * @param {RegExp[]} expected
 */
function expectHeader(header, expected) {
  expected.forEach((pattern, i) => {
    if (!pattern.test(header[i] ?? '')) {
      throw new Error(`Header column ${i} "${header[i]}" does not match ${pattern}`);
    }
  });
}

/**
 * Geometric (instantaneous, no light-time) observer→Moon range per UTC instant, from a VECTORS
 * table. The observer table's "delta" is light-time corrected in the barycentric frame: the Earth
 * moves ~40 km along its orbit during the Moon's 1.3 s light time, so delta can differ from the
 * geometric distance by up to ±40 km.
 * @param {{ latitude: number, longitude: number, elevationM: number }} site
 * @param {string[]} times
 * @param {string[]} queries - receives the query URL
 * @returns {Promise<Map<number, number>>} epoch ms → range in km
 */
async function fetchGeometricRanges(site, times, queries) {
  const url = buildUrl({
    ...siteParams(site),
    EPHEM_TYPE: 'VECTORS',
    VEC_TABLE: '3',
    VEC_CORR: 'NONE',
    OUT_UNITS: 'KM-S',
    TLIST_TYPE: 'CAL',
    TLIST: times.map((t) => `'${t}'`).join(' '),
  });
  queries.push(url);
  const { result } = await query(url);
  const lines = result.split('\n');
  const soe = lines.indexOf('$$SOE');
  const eoe = lines.indexOf('$$EOE');
  const headerLine = lines.slice(0, soe).findLast((line) => /^\s*JDUT\s*,/.test(line));
  if (soe < 0 || eoe < soe || !headerLine) throw new Error('Malformed Horizons vector table');
  const split = (/** @type {string} */ line) => line.split(',').map((cell) => cell.trim());
  expectHeader(split(headerLine), [
    /^JDUT$/,
    /^Calendar Date \(UT ?\)$/,
    ...Array.from({ length: 7 }, () => /./),
    /^RG$/,
  ]);
  /** @type {Map<number, number>} */
  const ranges = new Map();
  for (const row of lines.slice(soe + 1, eoe).map(split)) {
    const date = (row[1] ?? '').replace(/^A\.D\. /, '');
    ranges.set(new Date(toIso(date)).getTime(), num(row[9], 'RG'));
  }
  return ranges;
}

async function fetchPositions() {
  /** @type {string[]} */
  const queries = [];
  /** @type {unknown[]} */
  const cases = [];
  let version = '';
  for (const { site: siteId, times } of POSITION_CASES) {
    const site = SITES[siteId];
    if (!site) throw new Error(`Unknown site ${siteId}`);
    const geometricRanges = await fetchGeometricRanges(site, times, queries);
    for (const apparent of /** @type {const} */ (['AIRLESS', 'REFRACTED'])) {
      const url = buildUrl({
        ...siteParams(site),
        TLIST_TYPE: 'CAL',
        TLIST: times.map((t) => `'${t}'`).join(' '),
        QUANTITIES: '2,4,10,20,24',
        ANG_FORMAT: 'DEG',
        EXTRA_PREC: 'YES',
        RANGE_UNITS: 'KM',
        TIME_DIGITS: 'FRACSEC',
        APPARENT: apparent,
      });
      queries.push(url);
      const response = await query(url);
      version = response.version;
      const { header, rows } = parseTable(response.result);
      const tag = apparent === 'AIRLESS' ? 'a' : 'r(?:fct)?';
      expectHeader(header, [
        /^Date__\(UT\)/,
        /^$/,
        /^$/,
        new RegExp(`^R\\.A\\._+\\(${tag}-app\\)`),
        new RegExp(`^DEC_+\\(${tag}-app\\)`),
        new RegExp(`^Azimuth_+\\(${tag}-app\\)`),
        new RegExp(`^Elevation_+\\(${tag}-app\\)`),
        /^Illu%$/,
        /^delta$/,
        /^deldot$/,
        /^S-T-O$/,
      ]);
      for (const row of rows) {
        const utc = toIso(row[0] ?? '');
        const geometricRangeKm = geometricRanges.get(new Date(utc).getTime());
        if (geometricRangeKm === undefined) throw new Error(`No geometric range for ${utc}`);
        cases.push({
          site: siteId,
          ...site,
          utc,
          refracted: apparent === 'REFRACTED',
          raHours: num(row[3], 'RA') / 15,
          decDeg: num(row[4], 'DEC'),
          azimuthDeg: num(row[5], 'azimuth'),
          altitudeDeg: num(row[6], 'elevation'),
          illuminatedPercent: num(row[7], 'Illu%'),
          lightTimeRangeKm: num(row[8], 'delta'),
          geometricRangeKm,
          stoDeg: num(row[10], 'S-T-O'),
        });
      }
    }
  }
  return { version, queries, cases };
}

async function fetchRts() {
  /** @type {string[]} */
  const queries = [];
  /** @type {unknown[]} */
  const cases = [];
  let version = '';
  /** @type {Record<string, string>} */
  const kinds = { r: 'rise', t: 'transit', s: 'set' };
  for (const { id, site: siteId, start, stop } of RTS_CASES) {
    const site = SITES[siteId];
    if (!site) throw new Error(`Unknown site ${siteId}`);
    const url = buildUrl({
      ...siteParams(site),
      START_TIME: start,
      STOP_TIME: stop,
      STEP_SIZE: '1m',
      R_T_S_ONLY: 'GEO',
      QUANTITIES: '4',
      APPARENT: 'REFRACTED',
      TIME_DIGITS: 'SECONDS',
    });
    queries.push(url);
    const response = await query(url);
    version = response.version;
    // Moon never above the horizon in the window: Horizons prints no table at all.
    const noEvents = response.result.includes('No ephemeris meets criteria');
    /** @type {string[][]} */
    let rows = [];
    if (!noEvents) {
      const table = parseTable(response.result);
      expectHeader(table.header, [
        /^Date__\(UT\)/,
        /^$/,
        /^$/,
        /^Azi_\(r-app\)$/,
        /^Elev_\(r-app\)$/,
      ]);
      rows = table.rows;
    }
    const events = rows
      .filter((row) => row[2] && kinds[row[2]])
      .map((row) => ({
        kind: kinds[row[2] ?? ''],
        utc: toIso(row[0] ?? ''),
        azimuthDeg: num(row[3], 'azimuth'),
        altitudeDeg: num(row[4], 'elevation'),
      }));
    cases.push({
      id,
      site: siteId,
      ...site,
      windowStartUtc: `${start.replace(' ', 'T')}:00.000Z`,
      windowEndUtc: `${stop.replace(' ', 'T')}:00.000Z`,
      events,
    });
  }
  return { version, queries, cases };
}

async function main() {
  const generatedAt = new Date().toISOString();
  const positions = await fetchPositions();
  const rts = await fetchRts();
  const write = async (/** @type {string} */ name, /** @type {object} */ data) => {
    const file = new URL(name, OUT_DIR);
    await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
    console.log(`wrote ${fileURLToPath(file)}`);
  };
  await write('horizons-positions.json', {
    generatedAt,
    horizonsApiVersion: positions.version,
    description:
      'Moon (301) topocentric apparent RA/Dec (of date), azimuth/elevation, Illu%, S-T-O angle ' +
      'from JPL Horizons; range twice: lightTimeRangeKm = observer-table delta (light-time ' +
      'corrected, barycentric), geometricRangeKm = VECTORS RG with VEC_CORR=NONE (instantaneous). ' +
      'TIME_TYPE=UT (UTC). Elevation is passed as altitude above ' +
      'the reference ellipsoid (km) — same number our code receives as height above sea level.',
    queries: positions.queries,
    cases: positions.cases,
  });
  await write('horizons-rts.json', {
    generatedAt,
    horizonsApiVersion: rts.version,
    description:
      'Moon rise/transit/set from JPL Horizons RTS mode, geometric horizon with refraction (GEO), ' +
      '1-minute steps: event times are accurate to about one minute. Horizons lists a transit ' +
      'only while the Moon is above the horizon, and lists lower (below-pole) meridian transits ' +
      'too. Empty events = Moon below the horizon for the whole window ("No ephemeris meets criteria").',
    queries: rts.queries,
    cases: rts.cases,
  });
}

await main();
