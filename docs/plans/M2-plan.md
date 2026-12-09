# M2: 2D map — implementation plan

> For agentic workers: follow superpowers:executing-plans, task by task. Steps use checkbox
> (`- [ ]`) syntax for tracking.
> Execution: native, in the main session.

**Goal.** A MapLibre map showing the observer, the Moon's direction now, and the day's moonrise
and moonset directions with local times and the phase. Clicking the map or dragging the marker
moves the observer.

**Architecture.**

- `src/core/geo/geodesic.ts` (pure, test-first) turns an azimuth and a length into geodesic
  points.
- `features/map2d` (lazy-loaded) builds GeoJSON and HTML markers from the shared Moon data and
  the store, and writes observer changes back to the store.

**New dependencies.** `maplibre-gl` ^6.21.0, `geographiclib-geodesic` 2.2.0.

**Spec.** [M2-design.md](M2-design.md), [../../CLAUDE.md](../../CLAUDE.md).

## Global constraints

- Everything from M1 still applies: core purity, < 1′ astronomy accuracy, UTC internally,
  zod-parsed external data, never loosening a tolerance, one milestone commit after
  `/code-review`.
- **Imports.**
  - MapLibre is imported only inside `features/map2d`, and that feature is reached only through a
    dynamic `import()`.
  - GeographicLib is imported only in `src/core/geo`.
  - Named imports only (MapLibre 6 has no default export).
- **Map events.** No console errors from the map: tile and style errors are handled by an
  `error` listener.
- **Features don't import each other.** Shared pieces live in `features/shared`.
- **Library docs.** MapLibre and GeographicLib APIs come from their shipped `.d.ts` files plus
  the official docs (Context7 is unavailable). Any API not already confirmed in M2-design.md is
  looked up before use.

## Review focus

1. Observer near the 180° meridian (e.g. Fiji, lon 178°), with the Moon to the east → the line
   is continuous, with no jump across the world. (Task 2 tests; Task 6 e2e.)
2. Moon below the horizon → dashed line, and the legend and text say so. (Tasks 4–5.)
3. A day with no moonrise or no moonset, or with two rises → only the events that exist are
   drawn, each labelled. (Task 4 tests, using the M1 Tromsø and Paris cases.)
4. No WebGL2, or the style can't be loaded → a message in the map area, and the rest of the app
   still works. (Task 5; Task 6 e2e with a failing style route.)
5. A click on the map → observer, URL and elevation are updated, the place name is cleared, and
   the map doesn't jump. A search → the map recentres. (Task 6 e2e.)

---

### Task 1: Dependencies and integration spike

**Files:** `package.json`, `pnpm-lock.yaml`, scratch component (deleted at the end of the task).

- [ ] Step 1: `pnpm add maplibre-gl@^6.21.0 geographiclib-geodesic@2.2.0`. Both are more than
      24 h old, so they pass the release-age policy.
- [ ] Step 2: GeographicLib import.
  - Confirm that `import { Geodesic } from 'geographiclib-geodesic'` type-checks under
    `tsconfig.core.json`, runs in Vitest (Node), and bundles with Vite.
  - If the UMD named import fails in Node, use the smallest working fix and record it (e.g.
    Vitest `server.deps.inline` for this one package).
- [ ] Step 3: MapLibre with Vite.
  - Use the official recipe: `?worker&url` import + `setWorkerUrl` + CSS import.
  - Build a throwaway map with the `dark` style.
  - Verify it renders in `pnpm build && pnpm preview` and in `pnpm dev`, with the worker request
    succeeding (no 404).
- [ ] Step 4: Run Playwright headless Chromium on that page and confirm WebGL2 is available, so
      the map renders. If it isn't, find out why before going on (e.g. a launch flag).
- [ ] Step 5: Record the facts found (interop fix, worker setup, headless WebGL2) in
      `.ai/progress.md`.

### Task 2: Geodesic paths in core (TDD)

**Files:** Create `src/core/geo/geodesic.ts` and `src/core/geo/geodesic.test.ts`.

**Interfaces — produces:**

```ts
export interface GeoPoint {
  latitude: number;
  longitude: number;
}
/** Points along the geodesic from `start` with initial azimuth `azimuthDeg` (true north,
 *  clockwise), `lengthM` long. Longitudes are unrolled (continuous, may leave [-180, 180])
 *  so a map can draw the line across the antimeridian. First point = start. */
export function geodesicPath(
  start: GeoPoint,
  azimuthDeg: number,
  lengthM: number,
  options?: { maxSegmentM?: number },
): GeoPoint[];
/** Geodesic distance in metres (WGS-84). */
export function geodesicDistanceM(a: GeoPoint, b: GeoPoint): number;
```

- [ ] Step 1 (red): tests.
  - Reference values: a few cases copied from GeographicLib's own test data (MIT; attribution in
    the test). Direct and inverse results within 1 mm / 1e-9°.
  - The first point equals the start.
  - Initial azimuth: the azimuth from the start to the second point matches the input within
    1e-6°.
  - Spacing: no segment is longer than `maxSegmentM`, and the path length equals `lengthM`.
  - Fiji (178° E) heading east for 1000 km: longitudes increase continuously past 180.
  - Edge cases: zero length gives just the start point; azimuths ≥ 360 or negative are accepted.
- [ ] Step 2 (green): implement with `Geodesic.WGS84.DirectLine` and
      `Position(s, STANDARD | LONG_UNROLL)`, plus `Inverse`.
- [ ] Step 3: Coverage stays at 100 % for `src/core`.

### Task 3: Shared pieces (no behaviour change)

**Files:**

- Move `features/moon/PhaseDisk.*` → `features/shared/`.
- Move `features/place/lookUpElevation.ts` → `features/shared/`.
- Create `features/shared/moonSky.ts`.
- Update `MoonResults.tsx`, `PlaceSearch.tsx`, `CoordinatesForm.tsx` and `App.tsx`.

**Interfaces — produces:**

```ts
export interface MoonSky {
  timeZone: string;
  position: MoonPosition;
  illumination: MoonIllumination;
  day: MoonDayEvents;
}
/** Memoised on (observer, instant, refraction); day events on the local-day bounds. */
export function useMoonSky(): MoonSky;
```

- [ ] Step 1: Move the files and update the imports.
- [ ] Step 2: `useMoonSky` reads the store and computes through a single shared memo, so the
      results panel and the map don't compute twice. `MoonResults` uses it.
- [ ] Step 3: All unit and e2e tests stay green, with no snapshot or text changes.

### Task 4: Map data (pure, unit-tested)

**Files:** Create `features/map2d/mapData.ts` and `features/map2d/mapData.test.ts`.

**Interfaces — produces:**

```ts
export type DirectionKind = 'moon' | 'rise' | 'set';
export interface DirectionLine {
  kind: DirectionKind;
  aboveHorizon: boolean;
  azimuthDeg: number;
  label: string;
  path: GeoPoint[];
}
export function directionLines(observer: Observer, sky: MoonSky, lengthM: number): DirectionLine[];
export function toFeatureCollection(
  lines: DirectionLine[],
): GeoJSON.FeatureCollection<GeoJSON.LineString>;
/** Length that reaches past the farthest visible corner (×1.5), clamped to [1 km, 5000 km]. */
export function lineLengthForView(observer: GeoPoint, corners: GeoPoint[]): number;
```

- [ ] Step 1 (red), with the M1 fixture cases:
  - Paris: a Moon line plus one line for each rise and set.
  - Tromsø up-all-day: a Moon line only.
  - Moon below the horizon gives `aboveHorizon: false`.
  - Labels use the place's zone, e.g. "Moonrise 10:08".
  - GeoJSON coordinates are `[lon, lat]`.
  - Length clamping behaves as specified.
- [ ] Step 2 (green): implement on top of `geodesicPath` and the M1 formatters.

### Task 5: `MoonMap` component

**Files:**

- Create `features/map2d/MoonMap.tsx`, `features/map2d/MoonMap.module.css` and
  `features/map2d/mapStyle.ts` (style URL, colours).
- Edit `app/App.tsx` (lazy import + `Suspense`).

- [ ] Step 1: Lazy loading. Use
      `React.lazy(() => import('../features/map2d/MoonMap').then(m => ({ default: m.MoonMap })))`,
      with a sized placeholder ("Loading map…") so the layout doesn't jump.
- [ ] Step 2: Create the map in an effect, from the store's observer.
  - Default zoom about 12, the OpenFreeMap `dark` style, and the attribution control (compact on
    mobile).
  - `map.remove()` on unmount.
  - Wrap the constructor in try/catch; on failure (no WebGL2), show "The map needs WebGL 2, which
    this browser doesn't provide. Everything else works."
- [ ] Step 3: Layers.
  - One GeoJSON source and line layers filtered by kind and `aboveHorizon`: the Moon line solid
    or dashed, rise and set lines thinner.
  - Update them with `setData` when the observer, instant, refraction or day changes, and on
    `moveend` (the length depends on the view).
- [ ] Step 4: Markers.
  - An observer marker (draggable; `aria-label` "Observer").
  - The phase disk at the tip of the Moon line.
  - Label markers ("Moonrise 10:08" / "Moonset 20:49") near the ends of the rise and set lines.
- [ ] Step 5: Interaction.
  - `click` (not a drag-pan) and the marker's `dragend` call
    `setObserver(roundObserver(...), null, { elevationKnown: false })` and then
    `lookUpElevation`. Longitudes are wrapped into [-180, 180].
  - An observer change that didn't come from the map recentres it: `flyTo`, or `jumpTo` when
    `prefers-reduced-motion` is set.
- [ ] Step 6: Errors. An `error` listener shows "Map tiles couldn't be loaded." in a small notice
      on the map, never in the console.

### Task 6: Layout, legend, e2e

**Files:** Edit `app/App.tsx` and `App.module.css`. Create `features/map2d/MapLegend.tsx` and
`e2e/map.spec.ts`. Edit `e2e/support.ts` (stub the OpenFreeMap style).

- [ ] Step 1: Layout per the design.
  - Desktop: controls on the left; map (about 60 % of the viewport height) and results on the
    right.
  - Mobile: map (about 45 %), then results, then controls.
- [ ] Step 2: Legend.
  - Solid line = Moon above the horizon, dashed = below, thin lines = moonrise and moonset.
  - The map region gets an `aria-label`, and the legend repeats today's azimuths as text.
- [ ] Step 3: e2e.
  - Shared fixture: route the OpenFreeMap style to a minimal local style; fail any other
    `tiles.openfreemap.org` request loudly.
  - `map.spec.ts` covers:
    - The canvas, observer marker, phase disk and rise/set labels render for the Paris fixture
      date.
    - A click at an offset from the centre changes `lat`/`lon` in the URL, sets `elev` from the
      stub, and the heading shows the coordinates.
    - A search recentres the map, and the marker stays at the centre.
    - A failing style shows the message, and the results still work.
- [ ] Step 4: The existing specs stay green; the console-error guard applies to every spec.

### Task 7: Verification and milestone wrap-up

- [ ] Step 1: Playwright on a fresh build with the real tiles.
  - Desktop and mobile screenshots go to `docs/screenshots/M2/`: Paris with the Moon up; Tromsø
    up all day; a Fiji antimeridian case.
  - Zero console errors.
- [ ] Step 2: Measure the bundle. The initial chunk must not grow by more than a few kB, and the
      map chunk is reported.
- [ ] Step 3: `/simplify`, then `/code-review`, then fix the findings.
- [ ] Step 4: Fresh `typecheck`, `lint`, `test:cov` (core 100 %), `build` and `e2e`.
- [ ] Step 5: Update the README (M2 demo steps and attribution), the CLAUDE.md milestone line if
      needed, and `.ai/progress.md`.
- [ ] Step 6: One commit, push to `origin/main`, then stop and wait.
