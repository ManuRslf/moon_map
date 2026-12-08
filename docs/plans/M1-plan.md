# M1 — Scaffold, core Moon calculations, Horizons tests, minimal UI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> Execution method chosen: **native** (implemented in the main session), user said "start now".

**Goal:** A working app where a user picks a place and a local date/time and sees Horizons-verified Moon position, phase, illumination and rise/transit/set.

**Architecture:** Pure `src/core` (astronomy-engine + Temporal) computes everything from `(Observer, Date)`; `src/providers` wrap Photon and Open-Meteo behind interfaces with zod + TTL cache; `src/features` render panels from a Zustand store mirrored in the URL.

**Tech Stack:** TypeScript ~6.0 strict, React 19, Vite 8, Vitest 5, Playwright 1.65, ESLint 10 + typescript-eslint, Prettier, astronomy-engine 2.1.19, temporal-polyfill, @photostructure/tz-lookup, zod 4, zustand 5, idb-keyval.

**Spec:** [M1-design.md](M1-design.md), [../../instructions.md](../../instructions.md), [../../CLAUDE.md](../../CLAUDE.md)

## Global Constraints

- `src/core`: no React, DOM, `fetch`, `Date.now()`; compiled by `tsconfig.core.json` without the DOM lib.
- Angular accuracy vs Horizons: < 1′ great-circle separation. Never loosen a tolerance to pass.
- UTC instants internally; local time only at input/display, via Temporal in the place's IANA zone.
- Every external response parsed with zod; failures are typed `ProviderError`s, never partial data.
- Units at core boundary: degrees, km, metres for elevation; azimuth from true north, clockwise.
- Photon: search on submit only (public instance is for "very occasional searches").
- Open-Meteo attribution link shown wherever its data (elevation) is displayed.
- Single milestone commit at the end (user's workflow), after `/code-review`.

## Review Focus

1. User picks a local time inside a DST gap or overlap → visible notice of what instant was used, never a silent shift. (Task 5 tests; Task 9 UI.)
2. High-latitude day with no rise or no set → "up all day" / "down all day" instead of blanks or errors. (Task 6 Tromsø test.)
3. Hand-edited URL (`lat=999`, `t=garbage`, missing params) → defaults for the bad fields + visible notice. (Task 8 tests.)
4. Geocoder/elevation network failure, HTTP error, empty results, or schema-violating JSON → readable message, app stays usable. (Task 7 tests; Task 9 UI.)
5. Coordinates at the antimeridian / open ocean (`lon = 180`, `-180`, mid-Pacific) → valid IANA zone (incl. `Etc/GMT±N`) and no NaN. (Task 5 tests.)

---

### Task 1: Scaffold and tooling

**Files:** Create `package.json`, `pnpm-workspace.yaml` (only if pnpm needs build-script approvals), `tsconfig.json`, `tsconfig.app.json`, `tsconfig.core.json`, `tsconfig.node.json`, `vite.config.ts`, `playwright.config.ts`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.gitignore`, `.env.example`, `index.html`, `src/main.tsx`, `src/app/App.tsx` (placeholder), `src/vite-env.d.ts`, `CLAUDE.md` (approved text).

- [ ] Step 1: `pnpm add` runtime deps and `pnpm add -D` dev deps (exact list in CLAUDE.md "Stack"); `typescript@~6.0.3`.
- [ ] Step 2: Scripts: `dev`, `build` (`tsc -b && vite build`), `preview`, `test` (`vitest run`), `test:watch`, `test:cov`, `e2e` (`playwright test`), `lint` (`eslint . && prettier --check .`), `format`, `typecheck` (`tsc -b`), `fixtures:horizons` (`node scripts/fetch-horizons.ts`).
- [ ] Step 3: ESLint flat config: typescript-eslint strict-type-checked, react-hooks, react-refresh, prettier last; `no-restricted-imports` in `src/core/**` (react, react-dom, zustand, zod, idb-keyval, `**/features/**`, `**/providers/**`, `**/app/**`) and in `src/providers/**` (react, `**/features/**`, `**/app/**`).
- [ ] Step 4: Vitest in `vite.config.ts`: environment `node`, include `src/**/*.test.ts`, coverage v8 with thresholds 95 % lines/branches/functions on `src/core/**` (excluding fixtures/test helpers).
- [ ] Step 5: Verify: `pnpm typecheck && pnpm lint && pnpm build` exit 0; `pnpm test` reports "No test files" without failing (`passWithNoTests`).

### Task 2: JPL Horizons fixtures

**Files:** Create `scripts/fetch-horizons.ts`, `src/core/astro/fixtures/horizons-positions.json`, `src/core/astro/fixtures/horizons-rts.json`, `src/core/astro/fixtures/README.md`.

**Interfaces — Produces** (JSON shape, read by tests through `src/core/astro/fixtures/index.ts`):

```ts
interface PositionFixture {
  site: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  utc: string;
  refracted: boolean;
  raHours: number;
  decDeg: number;
  azimuthDeg: number;
  altitudeDeg: number;
  distanceKm: number;
  illuminatedPercent: number;
  stoDeg: number;
}
interface RtsFixture {
  site: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  windowStartUtc: string;
  windowEndUtc: string;
  events: { kind: 'rise' | 'transit' | 'set'; utc: string }[];
}
// each file: { generatedAt, horizonsApiVersion, queries: string[] /* exact URLs */, cases: [...] }
```

- [ ] Step 1: Probe the live API once by hand (`curl`) to confirm: `CENTER='coord@399'`, `SITE_COORD` = `'E-lon,lat,alt_km'`, `TLIST` + `TLIST_TYPE='CAL'`, `QUANTITIES='2,4,10,20,24'`, `ANG_FORMAT='DEG'`, `EXTRA_PREC='YES'`, `CSV_FORMAT='YES'`, `RANGE_UNITS='KM'`, `TIME_DIGITS='FRACSEC'`, `APPARENT` `AIRLESS`/`REFRACTED`, and the RTS form (`STEP_SIZE='1m'` + `R_T_S_ONLY`/`GEO`). Record the CSV header.
- [ ] Step 2: Script: for each site × {AIRLESS, REFRACTED} one TLIST query (4–6 times per site), parse `$$SOE…$$EOE` CSV rows by header name; one RTS query per site over 2 UTC days (`GEO` horizon, 1-minute steps). Sites/times per design doc. Space requests ≥ 1.5 s.
- [ ] Step 3: Run it; check every site has rows with Moon both above and below the horizon (refracted rows only matter above −1°); commit the JSON + README describing exactly how to regenerate.

### Task 3: `moonPosition` + `compassPoint` (TDD)

**Files:** Create `src/core/types.ts`, `src/core/astro/moon.ts`, `src/core/astro/moon.test.ts`, `src/core/astro/fixtures/index.ts` (fixture loader + `separationArcmin` test helper), `src/core/geo/compass.ts`, `src/core/geo/compass.test.ts`.

**Interfaces — Produces:**

```ts
export interface Observer {
  latitude: number;
  longitude: number;
  elevationM: number;
}
export interface MoonPosition {
  azimuthDeg: number;
  altitudeDeg: number;
  raHours: number;
  decDeg: number;
  distanceKm: number;
}
export function moonPosition(
  observer: Observer,
  instant: Date,
  options: { refraction: boolean },
): MoonPosition;
export function compassPoint(azimuthDeg: number): string; // 16-wind: 'N','NNE',…,'NNW'
```

- [ ] Step 1 (RED): `moon.test.ts` — `it.each(airless fixtures)('matches Horizons airless az/alt within 1′ at %s')`: `separationArcmin({az,alt} ours, horizons) < 1`; same for RA/Dec (`< 1`); `distanceKm` relative error `< 1e-4`; `it.each(refracted fixtures with altitude > 0)('matches Horizons refracted az/alt within 1′')`. Also: azimuth always in `[0, 360)`; refraction raises altitude above the horizon and never changes azimuth.
- [ ] Step 2: Run `pnpm test src/core/astro/moon.test.ts` → fails with "moonPosition is not a function"/module not found.
- [ ] Step 3: Implement with `Equator(Body.Moon, instant, obs, true, true)` → `Horizon(instant, obs, ra, dec, refraction ? 'normal' : undefined)`; distance = `eq.dist * KM_PER_AU`. RA/Dec reported = refracted ones when refraction on (matches Horizons `r-apparent`).
- [ ] Step 4: Green. If any case exceeds 1′: systematic-debugging (time scale, airless vs refracted, ellipsoid/elevation, light-time) before anything else; report numbers if the library is the cause.
- [ ] Step 5: `compass.test.ts`: `0→'N'`, `11.24→'N'`, `11.25→'NNE'`, `90→'E'`, `348.75→'N'`, `359.9→'N'`, `-90→'W'`, `720→'N'`. RED → implement → GREEN.

### Task 4: `moonIllumination` (TDD)

**Files:** Create `src/core/astro/phase.ts`, `src/core/astro/phase.test.ts`.

**Interfaces — Produces:**

```ts
export type PhaseName =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';
export interface MoonIllumination {
  illuminatedFraction: number;
  phaseAngleDeg: number;
  elongationLonDeg: number;
  phaseName: PhaseName;
  waxing: boolean;
}
export function moonIllumination(observer: Observer, instant: Date): MoonIllumination;
export function phaseNameFor(elongationLonDeg: number): PhaseName;
```

- [ ] Step 1 (RED): vs Horizons — `|phaseAngleDeg − STO| < 1/60`; `|illuminatedFraction − Illu%/100| < 3e-4` (the fraction change from a 1′ phase-angle error is ≤ 1.5e-4; doubled for Horizons' "assumed circular disk" model). Phase naming via exported pure `phaseNameFor(elongationLonDeg: number): PhaseName`: principal phase when within ±12.19° (±1 mean day, my call) of 0/90/180/270, otherwise the intermediate name — cases `0→new`, `12→new`, `13→waxing-crescent`, `90→first-quarter`, `150→waxing-gibbous`, `180→full`, `200→waning-gibbous`, `270→last-quarter`, `300→waning-crescent`, `359→new`; `waxing` ⇔ `0 < elongationLonDeg < 180`.
- [ ] Step 2: Verify RED.
- [ ] Step 3: Implement: topocentric phase angle = `AngleBetween(observer − moon, sun − moon)` using `GeoVector(Body.Moon, t, true)`, `GeoVector(Body.Sun, t, true)`, `ObserverVector(t, obs, false)`; fraction = `(1 + cos i) / 2`; `elongationLonDeg = MoonPhase(t)`.
- [ ] Step 4: GREEN.

### Task 5: Time zones and wall time (TDD)

**Files:** Create `src/core/time/zone.ts`, `src/core/time/zone.test.ts`.

**Interfaces — Produces:**

```ts
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}
export type WallTimeResolution =
  'exact' | 'nonexistent-shifted-forward' | 'ambiguous-earlier-chosen';
export function timeZoneAt(latitude: number, longitude: number): string;
export function wallTimeToInstant(
  wall: WallTime,
  timeZone: string,
): { instant: Date; resolution: WallTimeResolution };
export function instantToWallTime(
  instant: Date,
  timeZone: string,
): WallTime & { offsetMinutes: number };
export function localDayBounds(instant: Date, timeZone: string): { start: Date; end: Date };
```

- [ ] Step 1 (RED): `timeZoneAt(48.8566, 2.3522) === 'Europe/Paris'`; Sydney `'Australia/Sydney'`; mid-Pacific `(0, -160)` matches `/^(Etc\/GMT[+-]\d+|Pacific\/.+)$/`; `lon=180` and `-180` return a non-empty zone. `wallTimeToInstant({2026,3,29,2,30}, 'Europe/Paris')` → `resolution 'nonexistent-shifted-forward'`, instant `2026-03-29T01:30:00Z`; `{2026,10,25,2,30}` → `'ambiguous-earlier-chosen'`, `2026-10-25T00:30:00Z`; normal `{2026,12,8,21,30}` → `exact`, `20:30Z`. `instantToWallTime` round-trip + `offsetMinutes` 60 (winter) / 120 (summer) Paris. `localDayBounds` for 2026-03-29 Paris spans 23 h, 2026-10-25 spans 25 h, ordinary day 24 h.
- [ ] Step 2: Verify RED. Step 3: Implement with `@photostructure/tz-lookup` + `Temporal` (`temporal-polyfill`), `disambiguation: 'compatible'`, detect gap/overlap by comparing `'earlier'` vs `'later'` results and round-tripping the wall time. Step 4: GREEN.

### Task 6: Rise / transit / set (TDD)

**Files:** Create `src/core/astro/moonEvents.ts`, `src/core/astro/moonEvents.test.ts`.

**Interfaces — Consumes:** `moonPosition` (Task 3). **Produces:**

```ts
export type MoonEventKind = 'rise' | 'transit' | 'set';
export interface MoonEvent {
  kind: MoonEventKind;
  time: Date;
  azimuthDeg: number;
  altitudeDeg: number;
}
export interface MoonDayEvents {
  events: MoonEvent[];
  status: 'normal' | 'up-all-day' | 'down-all-day';
}
export function moonEventsBetween(
  observer: Observer,
  start: Date,
  end: Date,
  options: { refraction: boolean },
): MoonDayEvents;
```

- [ ] Step 1 (RED): for every Horizons RTS event not within 5 min of its window edge, a same-kind event exists with `|Δt| ≤ 60 s + 1′ / |dAlt/dt|` (rate from `moonPosition` finite difference; 60 s = Horizons step resolution). Events sorted by time, all inside `[start, end)`. A window with two rises (constructed 50-hour window) returns both. Tromsø window where Horizons has no rise/set → status `up-all-day` or `down-all-day` matching the sign of the Moon's altitude in Horizons data.
- [ ] Step 2: Verify RED. Step 3: Implement: loop `SearchRiseSet(Body.Moon, obs, ±1, cursor, remainingDays)` and `SearchHourAngle(Body.Moon, obs, 0, cursor, +1)` until past `end`; azimuth/altitude from `moonPosition(observer, time, options)`; status via most recent rise vs set before `start` (`SearchRiseSet` with negative `limitDays`, 30 days). Step 4: GREEN.

### Task 7: Providers (TDD)

**Files:** Create `src/providers/errors.ts`, `src/providers/cache/ttlCache.ts` (+ test), `src/providers/geocoding/GeocodingProvider.ts`, `src/providers/geocoding/photon.ts` (+ test), `src/providers/elevation/ElevationProvider.ts`, `src/providers/elevation/openMeteoElevation.ts` (+ test).

**Interfaces — Produces:**

```ts
export class ProviderError extends Error {
  readonly kind: 'network' | 'http' | 'invalid-response' | 'aborted';
}
export interface TtlCache<T> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
}
export function createTtlCache<T>(options: {
  name: string;
  ttlMs: number;
  now?: () => number;
  persist?: boolean;
}): TtlCache<T>;
export function cached<T>(cache: TtlCache<T>, key: string, load: () => Promise<T>): Promise<T>;
export interface Place {
  name: string;
  label: string;
  latitude: number;
  longitude: number;
}
export interface GeocodingProvider {
  search(query: string, signal?: AbortSignal): Promise<Place[]>;
}
export function createPhotonGeocoder(options?: {
  baseUrl?: string;
  fetchFn?: typeof fetch;
  cache?: TtlCache<Place[]>;
}): GeocodingProvider;
export interface ElevationProvider {
  elevationAt(latitude: number, longitude: number, signal?: AbortSignal): Promise<number>;
}
export function createOpenMeteoElevation(options?: {
  baseUrl?: string;
  fetchFn?: typeof fetch;
  cache?: TtlCache<number>;
}): ElevationProvider;
```

- [ ] Step 1: Probe live endpoints with `curl -i` (CORS header, real Photon payload, `lang` support, Open-Meteo error body); save trimmed real responses as test fixtures.
- [ ] Step 2 (RED): cache — returns value before TTL, `undefined` after (injected `now`), survives a new instance when `persist` (fake-indexeddb), memory-only works without IndexedDB. Photon — maps fixture to `Place[]` (`label` = name + city/state/country, de-duplicated parts), sends `q`/`limit`, trims query, empty query → `[]` without fetching, HTTP 500 → `ProviderError('http')`, malformed JSON → `'invalid-response'`, fetch rejection → `'network'`, abort → `'aborted'`, second identical query served from cache. Elevation — `{"elevation":[38.0]}` → `38`, `{"error":true,"reason":…}` 400 → `'http'` with reason, wrong shape → `'invalid-response'`.
- [ ] Step 3: Verify RED. Step 4: Implement (zod schemas next to each provider). Step 5: GREEN.

### Task 8: App state and URL sync (TDD for pure parts)

**Files:** Create `src/app/urlState.ts` (+ test), `src/app/store.ts`, `src/app/useUrlSync.ts`, `src/app/services.ts` (composition root: provider instances).

**Interfaces — Produces:**

```ts
export interface UrlState {
  observer: Observer;
  placeName: string | null;
  instant: Date;
  refraction: boolean;
}
export function parseUrlState(
  search: string,
  defaults: UrlState,
): { state: UrlState; invalid: string[] };
export function serializeUrlState(state: UrlState): string; // lat/lon 5 dp, elev integer m, t ISO UTC to the minute
export const useAppStore; // zustand: UrlState & { setObserver(o: Observer, placeName: string | null): void; setElevation(m: number): void; setInstant(d: Date): void; setRefraction(on: boolean): void }
```

- [ ] Step 1 (RED): round-trip; `lat=999` → default lat + `invalid` contains `'lat'`; `t=garbage` → default instant + `'t'`; missing params → defaults, `invalid` empty; `refr=1`/`0`; `place` URL-decoded; `elev` negative allowed (Dead Sea) but bounded `[-500, 9000]`.
- [ ] Step 2: RED → implement with zod → GREEN. Store + hook have no logic beyond wiring (covered by e2e).

### Task 9: UI (frontend-design + vercel-react-best-practices)

**Files:** Create `src/features/place/PlaceSearch.tsx`, `src/features/place/CoordinatesForm.tsx`, `src/features/timeline/DateTimePicker.tsx`, `src/features/moon/MoonResults.tsx`, CSS modules next to each, `src/styles/global.css`; modify `src/app/App.tsx`.

- [ ] Step 1: Read the frontend-design skill; pick the visual direction (night-sky, high-contrast, numbers-first) and tokens in `global.css`.
- [ ] Step 2: Build panels: search form (submit-only, results as buttons in a list, `aria-live` status), coordinates/elevation fields, date+time inputs in the place's zone with zone name/UTC offset/UTC time and DST notices, "Now" button, refraction switch, results (azimuth + compass point, altitude with "above/below horizon", distance, RA/Dec, phase name, illumination %, rise/transit/set local times + azimuths, all-day status), attribution footer (Open-Meteo, Photon/OSM).
- [ ] Step 3: Verify: `pnpm typecheck && pnpm lint && pnpm build`.

### Task 10: E2E, browser check, review, commit

**Files:** Create `e2e/m1-moon.spec.ts`, `docs/screenshots/M1/*.png`; modify `README.md`.

- [ ] Step 1: Spec (Photon + Open-Meteo routed to fixtures): loads Paris URL → shown azimuth/altitude within 0.1° of Horizons fixture; search "Paris" → pick result → URL `lat`/`lon`/`place` updated and elevation shown; change time → URL `t` changes; refraction toggle changes altitude; invalid URL shows notice; zero console errors. Run `pnpm e2e` → PASS.
- [ ] Step 2: Real browser via Playwright tools: main flow, desktop + mobile screenshots into `docs/screenshots/M1/`, console clean.
- [ ] Step 3: `/simplify` if any module grew; `/code-review`; fix findings.
- [ ] Step 4: verification-before-completion: fresh `pnpm typecheck && pnpm lint && pnpm test && pnpm test:cov && pnpm build && pnpm e2e`; checklist against design doc.
- [ ] Step 5: README (run/demo), commit `feat(m1): …`, push to `origin/main`.
