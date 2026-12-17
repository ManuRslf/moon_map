# Alps alignments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show, on the 2D map, the Alpine summits visible from the chosen place that the Moon passes
around during the timeline's day: a heat map, a glow on the summits the Moon is around now, and an
edge arrow to the day's best alignment when it is off-screen; switchable in Settings.

**Architecture:** Pure geometry in `src/core/alps/` (sight lines with curvature + refraction,
terrain sampling, alignment search). A `TerrainProvider` (AWS Terrarium tiles) in
`src/providers/terrain/`. `src/features/alps/` loads the bundled summits, fetches tiles, runs the
heavy work in a Web Worker and writes the result to the store; `src/features/map2d/` draws it
(heat, glow, label, arrow, key) from the store.

**Tech Stack:** TypeScript, React 19, Zustand, MapLibre (`heatmap` + `circle` layers, HTML
markers), Vite module worker, astronomy-engine via the existing core, GeographicLib (existing),
Vitest, Playwright. No new package.

**Spec:** `docs/plans/alps-design.md`

## Global Constraints

- No new npm package. Tiles decoded with `createImageBitmap` + `OffscreenCanvas` (browser).
- Moon positions only through the existing core (`moonTrack` / `moonPosition`, topocentric,
  astronomy-engine). The store's `refraction` switch drives both the Moon (`'normal'` vs airless)
  and the sight lines (`k = 0.13` vs `k = 0`).
- `src/core/` stays pure: no DOM, fetch, React or `Date.now()`; written test-first.
- Units at the core boundary: degrees (azimuth from true north, clockwise), metres for heights
  and sight-line distances (named `…M`), km where existing APIs use km.
- Tolerances from the design: "around the summit" = sky separation ≤ the **closeness** setting
  (Close 1°, Around 3° default, Nearby 6°); heat weight `max(0, 1 − separation / (2 × closeness))`;
  eye height **1.7 m** above `observer.elevationM`.
- Terrain tiles: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`,
  decode `(R * 256 + G + B / 256) − 32768` m. Fetched only while the switch is on **and** a
  summit is in range. Budget: ≤ 80 tiles for a place in the middle of the Alps; visibility ≤ 3 s
  on a laptop. Never partial results: any failed tile → status `failed`.
- Credits wherever the data shows (Settings › About, and the map's credit line while the layer
  exists), verbatim:
  - `Summits © OpenStreetMap contributors (ODbL)`
  - `Mapzen`
  - `Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers`
  - `SRTM terrain data courtesy of the U.S. Geological Survey`
  - `Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich`
- Settings: key `moon-map:alps`, default on, and key `moon-map:alps-closeness`, default
  `'around'`; stored like `moon-map:moonlight`.
- Copy (exact): switch "Alps alignments"; hint "Summits the Moon passes around today, seen from
  your place."; group "How close" with "Close" / "Moon touching the summit", "Around" / "Moon
  beside the summit", "Nearby" / "Moon in the same view"; key lines "Summits near the Moon's path today", "Moon by {name} now",
  "No summit lines up today", "Finding summits…"; failure "Mountain heights couldn't load: Alps
  alignments are unavailable for now."; borderline suffix "may be hidden"; arrow name
  "{name}, {height}, lines up at {HH:MM}".
- Network scripts send `User-Agent: moon-map-data-script` (no personal details).
- Never loosen a tolerance or flip an expected fixture to pass: report to the user.
- Repo conventions: no `any`, no unexplained `!`, named exports, colocated tests, one commit at
  the end on branch `alps-alignments`.

## Review Focus

1. **The observer stands on (or next to) a summit** — distance ≈ 0: no NaN or division by zero;
   that summit is excluded (< 200 m away), the others still classified. Test in Task 6.
2. **The place changes while tiles load** (a drag, a search) — the stale run is aborted and its
   result never reaches the store. Test in Task 7.
3. **One tile fails among many** — status `failed` with the notice, no partial heat; the next
   place tries again. Test in Task 7.
4. **The switch goes off mid-computation** — nothing appears afterwards; no further tile
   requests. Tests in Task 7 (engine) and Task 9 (e2e).
5. **A 23- or 25-hour local day (DST)** — the day searched is `localDayBounds` in the place's
   zone; an alignment after 23:00 on the fall-back day is found. Test in Task 6.

---

### Task 1: Sight geometry and line of sight (core)

**Files:**

- Create: `src/core/alps/sight.ts`, `src/core/alps/sight.test.ts`

**Interfaces:**

- Produces:
  - `EARTH_RADIUS_M = 6_371_008.8`, `REFRACTION_K = 0.13`, `EYE_HEIGHT_M = 1.7`
  - `effectiveRadiusM(refraction: boolean): number` — `EARTH_RADIUS_M / (1 − k)`
  - `apparentElevationDeg(distanceM: number, targetHeightM: number, eyeHeightM: number, refraction: boolean): number`
    — exact on the sphere of effective radius `R′`, with `θ = d / R′`:
    `atan2((R′ + h) cos θ − (R′ + h0), (R′ + h) sin θ)` in degrees.
  - `maxSightDistanceM(eyeHeightM: number, targetHeightM: number, refraction: boolean): number`
    — `√(2R′·max(h0,0)) + √(2R′·max(h,0))`
  - `type Visibility = 'visible' | 'borderline' | 'hidden'`
  - `interface ProfileSample { distanceM: number; heightM: number }`
  - `lineOfSight(input: { profile: readonly ProfileSample[]; targetDistanceM: number; targetHeightM: number; eyeHeightM: number; refraction: boolean; marginDeg: number; guardM: number }): { visibility: Visibility; clearanceDeg: number }`
    — clearance = target's elevation − the highest elevation among samples with
    `guardM < distanceM < targetDistanceM − guardM`; `> marginDeg` visible, `< −marginDeg` hidden,
    otherwise borderline. No samples in range → visible with `clearanceDeg = Infinity`.

- [ ] **Step 1: Write the failing tests** (`sight.test.ts`)
  - `apparentElevationDeg on flat ground at 10 km matches the closed form`:
    `apparentElevationDeg(10_000, 100, 2, false)` ≈ `atan((100 − 2 − 10_000² / (2R)) / 10_000)`
    within 1e-4°.
  - `Mont Blanc from 170 km drops ~2.3 km airless, ~2.0 km with refraction`:
    `apparentElevationDeg(170_000, 4806, 300, false)` within 0.005° of `0.7545°` and with
    `true` within 0.005° of `0.8541°` (closed form `atan((4806 − 300 − d²/2R′)/d)`; derive the
    exact expected values in the test from `effectiveRadiusM`, not by hand).
  - `the effective radius grows with refraction`: `effectiveRadiusM(true) / effectiveRadiusM(false)`
    = `1 / 0.87` within 1e-12.
  - `maxSightDistanceM for Mont Blanc from sea level is ~247.5 km airless`: within 0.5 km.
  - `lineOfSight: clear, blocked, borderline` on synthetic profiles (flat 0 m; a 1500 m ridge at
    20 km in front of a 2000 m summit at 50 km from eye 500 m → hidden; a ridge set so clearance
    is 0.01° with margin 0.05° → borderline); `clearanceDeg` sign matches.
  - `lineOfSight ignores samples inside the guard at both ends` (a spike at 50 m from the eye and
    at 50 m before the target with `guardM = 100` → visible).
- [ ] **Step 2: Run** `pnpm test src/core/alps/sight.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/core/alps/sight.ts` with the signatures above.
- [ ] **Step 4: Run** `pnpm test src/core/alps/sight.test.ts` — Expected: PASS.

### Task 2: Alignment on the sky (core)

**Files:**

- Create: `src/core/alps/alignment.ts`, `src/core/alps/alignment.test.ts`,
  `src/core/alps/types.ts`

**Interfaces:**

- Consumes: `TrackPoint` from `src/core/astro/track.ts`; `Visibility` (Task 1).
- Produces (`types.ts`):
  - `interface Summit { id: number; name: string; latitude: number; longitude: number; heightM: number }`
  - `interface SeenSummit extends Summit { distanceM: number; azimuthDeg: number; elevationDeg: number; visibility: 'visible' | 'borderline' }`
  - `interface Approach { time: Date; separationDeg: number }`
  - `interface DaySummit extends SeenSummit { approach: Approach; weight: number }`
- Produces (`alignment.ts`):
  - `type Closeness = 'close' | 'around' | 'nearby'`;
    `CLOSENESS_DEG: Record<Closeness, number> = { close: 1, around: 3, nearby: 6 }`
  - `interface SkyDirection { azimuthDeg: number; altitudeDeg: number }`
  - `skySeparationDeg(a: SkyDirection, b: SkyDirection): number` (haversine on the sky sphere)
  - `heatWeight(separationDeg: number, aroundDeg: number): number` — fades to 0 at `2 × aroundDeg`
  - `closestApproach(track: readonly TrackPoint[], target: SkyDirection): Approach` — the minimum
    sample, refined by a parabola through it and its neighbours (time and separation), clamped to
    the track's ends.
  - `summitsAround<T extends SeenSummit>(moon: SkyDirection, summits: readonly T[], aroundDeg: number): T[]` —
    separation (to `{ azimuthDeg, altitudeDeg: elevationDeg }`) ≤ `aroundDeg`, sorted by
    separation, ties by `heightM` descending.
  - `bestAlignment(summits: readonly DaySummit[]): DaySummit | null` — highest `weight` > 0, ties
    by `heightM` descending.

- [ ] **Step 1: Write the failing tests**
  - `skySeparationDeg is symmetric and wraps azimuth`: (359°, 0°) vs (1°, 0°) = 2°; zenith
    (any az, 90°) vs (x, 80°) = 10°.
  - `heatWeight` with `aroundDeg = 3`: 0 → 1, 3 → 0.5, 6 → 0, 9 → 0; with `aroundDeg = 1`:
    1 → 0.5, 2 → 0.
  - `closestApproach finds a pass between samples`: synthetic 1-minute track with azimuth
    increasing 0.25°/min at a constant altitude 1°, target (az at minute 30.4, altitude 2°) →
    separation within 0.01° of 1°, time within 30 s of minute 30.4.
  - `closestApproach at the track's end` returns the last sample's time (no extrapolation).
  - `summitsAround keeps ≤ 3° and sorts by separation then height`.
  - `bestAlignment ties go to the highest summit; none with weight 0 → null`.
- [ ] **Step 2: Run** `pnpm test src/core/alps/alignment.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `types.ts` and `alignment.ts`.
- [ ] **Step 4: Run** the same — Expected: PASS.

### Task 3: Terrain tiles and sight-line sampling (core)

**Files:**

- Create: `src/core/alps/terrain.ts`, `src/core/alps/terrain.test.ts`
- Modify: `src/core/geo/geodesic.ts` (+ test): add
  `geodesicInverse(a: GeoPoint, b: GeoPoint): { distanceKm: number; azimuthDeg: number }`
  (GeographicLib `Inverse`, azimuth normalised to [0, 360)).

**Interfaces:**

- Produces:
  - `TILE_SIZE = 256`; `interface TileKey { z: number; x: number; y: number }`;
    `tileId(key: TileKey): string` → `"z/x/y"`
  - `worldPixel(point: GeoPoint, z: number): { x: number; y: number }` (Web Mercator, 256 px tiles)
  - `groundResolutionM(latitude: number, z: number): number` → `156543.03392 · cos φ / 2^z`
  - `zoomForDistance(distanceM: number): number` — ≤ 10 km → 12, ≤ 30 km → 11, ≤ 80 km → 10,
    ≤ 150 km → 9, else 8 (initial table; Task 6's budget test may tighten it — ledger a Ruling)
  - `interface SightSample { point: GeoPoint; distanceM: number; z: number }`
  - `sightSamples(from: GeoPoint, to: GeoPoint, distanceM: number): SightSample[]` — points on the
    great circle (spherical slerp, not GeographicLib per point: millions of samples), spaced by
    `groundResolutionM` at `zoomForDistance` of each point's distance from `from`.
  - `tilesFor(samples: Iterable<SightSample>): TileKey[]` — unique tiles (with the right/bottom
    neighbour when a sample's bilinear footprint crosses a tile edge).
  - `type HeightAt = (point: GeoPoint, z: number) => number`
  - `heightsFromTiles(tiles: ReadonlyMap<string, Float32Array>): HeightAt` — bilinear in world
    pixel space across tile edges; throws `RangeError` naming the missing tile id.

- [ ] **Step 1: Write the failing tests**
  - `worldPixel`: (0, 0) at z0 → (128, 128); latitude 85.05112878 → y ≈ 0.
  - `groundResolutionM at the equator z0 is 156543 m`; halves per zoom.
  - `zoomForDistance` table edges (10 000 → 12, 10 001 → 11, 150 001 → 8).
  - `sightSamples are ordered, start after 0, end before the target, spacing ≤ resolution`.
  - `heightsFromTiles interpolates a synthetic gradient exactly, across a tile edge` (two tiles
    whose heights = world pixel x; a point at x = 255.5 returns 255.5).
  - `heightsFromTiles names the missing tile`.
  - `tilesFor covers every sample's footprint` (each sample's 4 bilinear pixels lie in the set).
  - `geodesicInverse` Paris → Geneva: distance within 0.1 km of `geodesicDistanceKm`, azimuth
    within 0.01° of GeographicLib `azi1` normalised.
- [ ] **Step 2: Run** `pnpm test src/core` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `terrain.ts` and `geodesicInverse`.
- [ ] **Step 4: Run** `pnpm test src/core && pnpm typecheck` — Expected: PASS.

### Task 4: Terrain provider

**Files:**

- Create: `src/providers/terrain/TerrainProvider.ts`, `src/providers/terrain/terrarium.ts`,
  `src/providers/terrain/terrarium.test.ts`
- Modify: `src/providers/http.ts` (+ test): add `fetchBlob(fetchFn, url, signal?): Promise<Blob>`
  with `fetchJson`'s error mapping (network / http / aborted).
- Modify: `src/app/services.ts`: `terrain: createTerrariumTerrain()`.

**Interfaces:**

- Consumes: `TileKey`, `TILE_SIZE` (Task 3); `ProviderError`, `createTtlCache`, `cached`.
- Produces:
  - `interface TerrainProvider { tile: (key: TileKey, signal?: AbortSignal) => Promise<Float32Array> }`
    — 256 × 256 heights, row-major, metres; throws `ProviderError` only.
  - `decodeTerrarium(rgba: Uint8ClampedArray): Float32Array`
  - `createTerrariumTerrain(options?: { baseUrl?: string; fetchFn?: typeof fetch; decodeImage?: (blob: Blob) => Promise<Uint8ClampedArray>; cache?: TtlCache<Float32Array> }): TerrainProvider`
    — default `decodeImage`: `createImageBitmap` → `OffscreenCanvas(256, 256)` →
    `getImageData`; wrong size or decode failure → `ProviderError('invalid-response')`. Cache name
    `terrain`, TTL one year (static data).

- [ ] **Step 1: Write the failing tests**
  - `decodeTerrarium follows the documented example`: one pixel rgb(137, 219, 68) → 2523.265625.
  - `tile() requests z/x/y.png under the base URL` (stub fetch + stub decode).
  - `tile() maps HTTP 404 to ProviderError 'http'` and a short buffer to `'invalid-response'`.
  - `tile() is cached`: second call, no fetch.
  - `fetchBlob` error mapping mirrors `fetchJson`'s tests.
- [ ] **Step 2: Run** `pnpm test src/providers` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pnpm test src/providers && pnpm typecheck` — Expected: PASS.

### Task 5: The summits file

**Files:**

- Create: `scripts/fetch-alps-peaks.mjs`; `package.json` script
  `"data:alps-peaks": "node scripts/fetch-alps-peaks.mjs"`
- Create (generated, committed): `src/features/alps/alpsPeaks.json`
- Create: `src/features/alps/peaks.ts`, `src/features/alps/peaks.test.ts`

**Interfaces:**

- Consumes: `Summit` (Task 2).
- Produces:
  - File shape: `{ "query": string, "fetchedAt": string, "attribution": string, "peaks": [[id, name, lat, lon, heightM], …] }`
    (lat/lon 5 decimals, height integer metres).
  - `parseAlpsPeaks(json: unknown): Summit[]` (zod) and `loadAlpsPeaks(): Promise<Summit[]>`
    (dynamic `import('./alpsPeaks.json')`, memoised).

- [ ] **Step 1: Write the script.** POST to `https://overpass-api.de/api/interpreter` with
      `node["natural"="peak"]["name"]["ele"](poly:"…")`; the polygon approximates the Alpine
      Convention perimeter (≈ 20 vertices, in the script); `ele` parsed as metres (strip units,
      commas; drop non-numeric); `User-Agent: moon-map-data-script`. The query string is written into
      the file.
- [ ] **Step 2: Run** `pnpm data:alps-peaks` — Expected: file written; print the count and the
      gzip size. Ledger both. Over 400 KB gzip → report to the user (the design keeps every named
      summit; no silent filtering).
- [ ] **Step 3: Write the failing tests** (`peaks.test.ts`): the file parses; contains Mont Blanc
      (4805–4809 m within 1 km of 45.8326, 6.8652), Matterhorn (4470–4480 m), Grossglockner
      (3790–3800 m); all ids unique; `parseAlpsPeaks` rejects a row with a non-numeric height.
- [ ] **Step 4: Run** `pnpm test src/features/alps` — Expected: FAIL (no `peaks.ts`).
- [ ] **Step 5: Implement** `peaks.ts`; **Run** again — Expected: PASS.

### Task 6: Classify summits and search the day (core) + real-terrain fixtures

**Files:**

- Create: `src/core/alps/classify.ts`, `src/core/alps/classify.test.ts`
- Create: `scripts/sightlines.fixtures.ts`, `scripts/fixtures.playwright.config.ts`;
  `package.json` script `"fixtures:sightlines": "playwright test --config scripts/fixtures.playwright.config.ts"`
- Create (generated, committed): `src/core/alps/fixtures/sightlines.json`
- Create: `src/core/alps/sightlines.test.ts`

**Interfaces:**

- Consumes: Tasks 1–3; `moonTrack`; `Observer`.
- Produces:
  - `SUMMIT_GUARD_M = 200`; `TERRAIN_MARGIN_DEG` (set in Step 6 from the fixtures; initial 0.05)
  - `summitsInRange(observer: Observer, refraction: boolean, summits: readonly Summit[]): Summit[]`
    — distance ≤ `maxSightDistanceM(elevationM + EYE_HEIGHT_M, heightM)` and ≥ `SUMMIT_GUARD_M`.
  - `planTiles(observer: Observer, summits: readonly Summit[]): TileKey[]`
  - `classifySummits(input: { observer: Observer; refraction: boolean; summits: readonly Summit[]; heightAt: HeightAt }): SeenSummit[]`
    — hidden ones dropped.
  - `dayAlignments(input: { observer: Observer; refraction: boolean; day: { start: Date; end: Date }; aroundDeg: number; seen: readonly SeenSummit[] }): DaySummit[]`
    — `moonTrack(observer, start, end, 1, { refraction })`, `closestApproach` per summit, weight
    by `heatWeight`; only `weight > 0` returned.

- [ ] **Step 1: Write the failing tests** (`classify.test.ts`, synthetic tiles via
      `heightsFromTiles`)
  - `out of range: Mont Blanc from Paris is not in range` → `[]`.
  - `the summit you stand on is excluded, its neighbours are not` (Review Focus 1).
  - `a ridge hides a lower summit behind it; flat ground shows it`.
  - `planTiles for a place in the middle of the Alps stays within 80 tiles` (real summits file
    from Task 5, Saas-Fee 46.108, 7.927, 1800 m).
  - `dayAlignments finds an alignment after 23:00 on the fall-back day` (Review Focus 5: a
    synthetic summit placed at the Moon's direction computed with `moonPosition` at 23:30 local
    on 2026-10-25 in Europe/Zurich; day from `localDayBounds`).
- [ ] **Step 2: Run** `pnpm test src/core/alps` — Expected: FAIL.
- [ ] **Step 3: Implement** `classify.ts`; **Run** — Expected: PASS.
- [ ] **Step 4: Write the fixture generator.** A Playwright spec run only by
      `pnpm fixtures:sightlines`: opens `about:blank`, fetches each needed tile in the page and decodes
      it with `OffscreenCanvas` (string-evaluated code), then on the Node side samples the profile with
      `sightSamples` + `heightsFromTiles` and writes `sightlines.json`: for each case
      `{ name, observer, target, expected, why, profile: [[distanceM, heightM], …] }`, plus
      `command`, `source` and `fetchedAt`. Cases: Mont Blanc from Geneva (Quai du Mont-Blanc,
      46.2096, 6.1503, 375 m) **visible**; from Lyon Fourvière (45.7622, 4.8225, 290 m) **visible**;
      Matterhorn from Zermatt (46.0207, 7.7491, 1608 m) **visible**; Mont Blanc from Annecy lakeside
      (45.8992, 6.1294, 448 m) **hidden** (to verify in Step 5).
- [ ] **Step 5: Run** `pnpm fixtures:sightlines`; for the hidden case, name the blocking ridge
      (distance, height) in `why`. If the data disagrees with an expected value, stop and report to
      the user — never flip the expectation.
- [ ] **Step 6: Write** `sightlines.test.ts`: each case's `lineOfSight` with
      `TERRAIN_MARGIN_DEG` gives `expected`. Set `TERRAIN_MARGIN_DEG` to the larger of 0.05° and the
      angle a one-pixel height error (30 m) subtends at the blocking ridge's distance in these
      fixtures; ledger the value. **Run** `pnpm test src/core/alps` — Expected: PASS.

### Task 7: Store, engine, worker, Settings, credits

**Files:**

- Modify: `src/app/store.ts` (+ test), `src/app/App.tsx`, `src/app/SettingsMenu.tsx`,
  `src/features/settings/About.tsx`
- Create: `src/features/alps/alpsEngine.ts`, `src/features/alps/alpsEngine.test.ts`,
  `src/features/alps/alps.worker.ts`, `src/features/alps/AlpsAlignments.tsx`,
  `src/features/alps/credits.ts`

**Interfaces:**

- Consumes: Tasks 2–6; `TerrainProvider`; `localDayBounds`; `useTimeZone`.
- Produces:
  - Store: `alpsAlignments: boolean` + `setAlpsAlignments(on: boolean)` (key `moon-map:alps`,
    default on); `alpsCloseness: Closeness` + `setAlpsCloseness(c: Closeness)` (key
    `moon-map:alps-closeness`, default `'around'`, unknown stored values → default); `alps: AlpsState` + `setAlps(state: AlpsState)` where
    `type AlpsState = { status: 'off' | 'out-of-range' | 'computing' | 'failed' } | { status: 'ready'; summits: DaySummit[] }`
  - `ALPS_CREDITS: readonly string[]` (the five lines, in `credits.ts`) used by About and the map.
  - Worker protocol (`alps.worker.ts`, thin: calls core only):
    `{ kind: 'place'; id; observer; refraction; summits; tiles: [string, Float32Array][] }` →
    `{ id; seen: SeenSummit[] }`; `{ kind: 'day'; id; observer; refraction; day; aroundDeg; seen }` →
    `{ id; summits: DaySummit[] }`; any throw → `{ id; error: string }`.
  - `createAlpsEngine(deps: { terrain: TerrainProvider; loadPeaks: () => Promise<Summit[]>; compute: { place(req): Promise<SeenSummit[]>; day(req): Promise<DaySummit[]> }; onState: (s: AlpsState) => void })`
    → `{ update(input: { on: boolean; observer: Observer; refraction: boolean; day: { start: Date; end: Date }; aroundDeg: number }): void; dispose(): void }`.
    Keeps `seen` per place + refraction; a day or closeness change only reruns `day`; a newer `update` aborts
    the older run (AbortController) and drops its results; tiles fetched 6 at a time.
  - `AlpsAlignments({ terrain }: { terrain: TerrainProvider })` renders nothing; creates the worker
    (`new Worker(new URL('./alps.worker.ts', import.meta.url), { type: 'module' })`) and the
    engine, and feeds `update` from the store (day = `localDayBounds(instant, timeZone)`).
    Mounted in `App` with `terrain={services.terrain}`.
  - Settings: a "Map" fieldset with the "Alps alignments" switch and its hint, then a "How close"
    radio group (three options, each a label, its one-line meaning and a small inline SVG of the
    Moon at that distance from a peak; `disabled` while the switch is off). About: the five
    credit lines.

- [ ] **Step 1: Write the failing tests** (`alpsEngine.test.ts`, fakes for terrain, peaks and
      compute; `store.test.ts`)
  - `off: no peaks load, no tiles, state 'off'`.
  - `out of range (Paris): no tile is requested, state 'out-of-range'`.
  - `in range: computing, then ready with the day's summits`.
  - `a place change mid-run aborts it; only the newer result lands` (Review Focus 2).
  - `one failing tile → 'failed', no partial summits; the next place retries` (Review Focus 3).
  - `switching off mid-run → 'off' and the late result is dropped` (Review Focus 4).
  - `a day change reuses the place's summits: no tile fetched, only day() runs`.
  - `a closeness change reruns only day(), with the new aroundDeg`.
  - Store: `alpsAlignments defaults to on and is remembered`; `alpsCloseness defaults to
'around', is remembered, and an unknown stored value falls back to 'around'`.
- [ ] **Step 2: Run** `pnpm test src/features/alps src/app` — Expected: FAIL.
- [ ] **Step 3: Implement** store, engine, worker, `AlpsAlignments`, Settings switch, About.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` — Expected: PASS.

### Task 8: Drawing on the map

**Files:**

- Modify: `src/features/map2d/mapStyle.ts`, `src/features/map2d/MoonMap.tsx`,
  `src/features/map2d/MapKey.tsx` (+ its CSS), `src/features/map2d/MoonMap.module.css`
- Create: `src/features/map2d/alpsLayer.ts` (+ test), `src/features/map2d/edgeArrow.ts`
  (+ test), `src/features/map2d/AlpsArrow.tsx` (+ CSS module)

**Interfaces:**

- Consumes: store `alps`, `alpsAlignments`, `alpsCloseness` (via `CLOSENESS_DEG`), `instant`, `units`; `useMoonSky().position`;
  `summitsAround`, `bestAlignment`; `ALPS_CREDITS`; `selectMapPadding`.
- Produces:
  - `ALPS_SOURCE = 'alps'`; `ALPS_LAYERS`: `alps-heat` (`heatmap`, weight `['get', 'weight']`,
    borderline features at half weight) and `alps-glow` (`circle`, filter `['get', 'around']`).
    Colours: one-hue sequential ramp checked with the dataviz validator against the dark map.
  - `alpsFeatures(summits: readonly DaySummit[], aroundIds: ReadonlySet<number>): FeatureCollection`
    — properties `{ id, weight, around, borderline }`.
  - `edgeArrow(target: { x: number; y: number }, rect: { left: number; top: number; right: number; bottom: number }, inset: number): { x: number; y: number; angleDeg: number } | null`
    — null when the target is inside `rect`; otherwise the point where the line from the rect's
    centre to the target leaves the rect (minus `inset`), and the screen angle.
  - The source carries `attribution: ALPS_CREDITS.join(' · ')`; added while `alps.status` is
    `ready`, removed otherwise.
  - The glowing summit's name: an HTML marker (no glyphs needed), "may be hidden" when borderline.
  - `AlpsArrow`: a button named "{name}, {formatElevation(height, units)}, lines up at
    {formatClock(time, tz)}", placed by `edgeArrow` in the free map rect (map size minus
    `selectMapPadding`), re-placed on `move` (one rAF per frame). Target: the summit the Moon is
    around now if off-screen, else `bestAlignment`. Click → `setInstant(approach.time)` and
    `fitBounds` over observer + summit with the padding plus 48 px.
  - MapKey lines and the failure notice (in MoonMap's notice slot) as in the copy constraints.

- [ ] **Step 1: Write the failing tests**: `alpsFeatures` properties and weights;
      `edgeArrow` null inside, right edge for a target far right (angle 90°), a corner case, inset
      respected.
- [ ] **Step 2: Run** `pnpm test src/features/map2d` — Expected: FAIL.
- [ ] **Step 3: Implement** layers, marker, arrow, key, notice. Run the dataviz validator on the
      ramp (`node <dataviz>/scripts/validate_palette.js "<hexes>" --mode dark`); ledger the result.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` — Expected: PASS.

### Task 9: e2e, screenshots, docs, review, commit

**Files:**

- Create: `e2e/alps.spec.ts`
- Modify: `e2e/support.ts` (flat Terrarium PNG route, built with `node:zlib` deflate + `crc32`;
  tile host stubbed in `stubbedApis` and requests recorded), `README.md`, `CLAUDE.md` (Stack:
  AWS Terrain Tiles, OSM summits extract), `.ai/progress.md`

**Interfaces:**

- Consumes: everything above. The alignment instant for Geneva is computed once with the core
  (`dayAlignments` over a flat profile) in a unit test and pasted into the spec with a comment.

- [ ] **Step 1: Write the e2e tests**
  - `around Mont Blanc from Geneva: the key names it and the heat is on` (at the computed
    instant: "Moon by Mont Blanc now", "Summits near the Moon's path today").
  - `zoomed in, the arrow points to the day's summit and its tap goes there` (zoom in with the
    map's control; the arrow's name matches; click → URL `t` = the alignment minute; arrow gone).
  - `the switch turns it all off, remembered; no tile is fetched while off` (Review Focus 4).
  - `"How close" changes what counts as around`: at an instant with the Moon ~2° from Mont Blanc
    (computed like the one above), "Moon by Mont Blanc now" shows with Around, disappears with
    Close, and no tile is fetched by the change.
  - `Paris is out of range: no tile request, no key line`.
  - `a failing tile shows the notice, never a partial heat map`.
  - Phone (390 × 844): the arrow stays clear of the pills and the card.
- [ ] **Step 2: Run** `pnpm e2e e2e/alps.spec.ts` — Expected: PASS (written after the feature;
      watch each fail first by breaking its assertion once, then restore).
- [ ] **Step 3: Run the main flow in a real browser** (dev server on a free port): Geneva, Lyon,
      Zermatt, Paris; desktop + 390 px; zero console errors; screenshots to `docs/screenshots/alps/`.
      Measure tiles and time for Saas-Fee; ledger them against the budget. `pnpm build`: the entry
      chunk grows by ≤ 5 kB gzip (summits and the worker are separate chunks); ledger the sizes.
- [ ] **Step 4: Docs**: README demo section, CLAUDE.md stack line, progress log.
- [ ] **Step 5: `/simplify`, `/code-review`**, fixes with failing tests first.
- [ ] **Step 6: Full suite**: `pnpm typecheck && pnpm lint && pnpm prettier --check . && pnpm test && pnpm e2e`
      — Expected: all green.
- [ ] **Step 7: Commit** (one commit on `alps-alignments`, the user's identity; never `instructions.md`).
