# Progress log — Moon Map

Read this first when resuming. It is the hand-off memory between sessions: current state,
decisions made along the way, open issues, next step. Update it after every task.

## Where things are

- Spec: `docs/brief.md` (user's original brief); `instructions.md` = current task (glass redesign). Project rules: `CLAUDE.md`.
- Milestone docs: `docs/plans/M1-design.md` (approved design), `docs/plans/M1-plan.md` (tasks).
- Remote: https://github.com/ManuRslf/moon_map.git (private), branch `main`, tracking `origin/main`.
  Remote started with one commit (README "# moon_map").

## Current status

**Milestone:** M3 (time slider + sky path), built on the branch `m3-time-slider`, merged and
not pushed. M1, M2 and the glass redesign are on `main` (the redesign commit ea4e4b2 and the
breakpoint fix 8bb91f4 are local only: push needs the user's OK).
**Execution:** native, while the user was away ("by continue i mean continue the milestone",
2026-12-09). The user approved the whole of M3 on 2026-12-09.

| M3 task (M3-plan.md)                         | Status         |
| -------------------------------------------- | -------------- |
| Design doc + plan                            | done, approved |
| 1 core `moonTrack` (TDD)                     | done           |
| 2 core time windows, neighbours, ticks (TDD) | done           |
| 3 track cache + `MoonSky.dayPath`            | done           |
| 4 sky dial path                              | done           |
| 5 chart geometry                             | done           |
| 6 Timeline card (chart, slider, nav, table)  | done           |
| 7 URL debounce, card reset, e2e, screenshots | done           |
| /simplify, /code-review, README, commit      | done           |

## Decisions log (beyond the approved proposal)

- 2026-12-08 — Skills installed at user's request: superpowers, context7, frontend-design (plugins,
  user scope); vercel-react-best-practices + web-design-guidelines copied to `~/.claude/skills/`
  from vercel-labs/agent-skills @ 5a37a63. Plugins load only in a new session.
- 2026-12-08 — Context7 MCP returns 401 "Authentication required" → user must authorize via `/mcp`.
  Until then: library docs from shipped `.d.ts` + official docs pages.
- 2026-12-08 — Photon public instance is for "very occasional searches" → search on submit only,
  no search-as-you-type (deviation from proposal; tell user).
- 2026-12-08 — Horizons RTS times have 1-minute resolution → event tolerance = 60 s + 1′/|dAlt/dt|.
- 2026-12-08 — astronomy-engine `Illumination()` is geocentric → topocentric phase angle computed
  from vectors (`GeoVector`, `ObserverVector`, `AngleBetween`).
- 2026-12-08 — Plans/specs live in `docs/plans/` (CLAUDE.md), not superpowers' default folders.
- 2026-12-08 — One commit per milestone (user workflow), pushed to origin/main.
- 2026-12-08 — pnpm release-age policy: vite 8.4.2 / eslint-config-prettier 10.2.0 were published
  the same day → pinned 8.4.1 / 10.1.9 instead of adding exclusions. Added @eslint/js (base rules).
- 2026-12-08 — tz-lookup README: ~5 % of inhabited points may get a zone with different offsets
  (near borders far from towns). Kept for M1 (approved); always show zone name; cross-check with
  Open-Meteo `timezone=auto` in M4.
- 2026-12-08 — e2e browser runs in Pacific/Auckland on purpose (app must ignore browser zone).
- 2026-12-08 — Distro Node 22.22 is built WITHOUT TypeScript support (ERR_NO_TYPESCRIPT) →
  `scripts/fetch-horizons.mjs` is plain JS with `// @ts-check` + JSDoc (checked by tsc via
  tsconfig.node.json allowJs/checkJs). No tsx dependency added.
- 2026-12-08 — Horizons quirks: refracted CSV header says `(rfct-app)`; empty RTS window prints
  "No ephemeris meets criteria" (no table); RTS lists lower (below-pole) transits and only while
  the Moon is above the horizon.
- 2026-12-08 — Rise/set definition difference (verified in library source): astronomy-engine
  scales its 34′ horizon refraction by standard-atmosphere density at observer elevation
  (`REFRACTION_NEAR_HORIZON * Atmosphere(h).density`); Horizons GEO assumes sea-level air. At
  Mauna Kea (4205 m) that is ~12′ less refraction → library rises later / sets earlier by ~1 min.
  Kept the library's (more realistic) behaviour; the RTS test shifts the Horizons time by
  34′×(1−density)/rate (≈0 at sea level). Tolerance unchanged (60 s + 1′/rate). Tell user.
- 2026-12-08 — Core state: moon 118/121 (3 = distance blocker), phase 80/80, zone 16/16,
  events 23/23, compass 12/12; coverage 100 % (two unreachable `??` fallbacks marked
  `v8 ignore` with reasons). Phase names: principal phase within ±12.19° (±1 day) — my call.
- 2026-12-08 — Live API checks: Photon & Open-Meteo both send `Access-Control-Allow-Origin: *`.
  Photon langs: default, de, en, fr (others → error). Open-Meteo: ocean → 0, Dead Sea → −427,
  bad params → HTTP 400 `{"error":true,"reason":…}`. Caches: Photon 30 d, elevation 365 d.
- 2026-12-08 — URL: location is a pair (lat+lon both valid or both defaulted); `t` must carry
  an explicit offset; lat/lon without `elev` → elevation looked up on load.
- 2026-12-08 — UI: twilight slate palette, Palatino-family serif (P052/URW Palladio on Linux) for
  place + big numbers, system sans for UI; phase disk SVG (schematic lit-limb side, mirrored for
  southern hemisphere); distance shown rounded to 100 km. Photon results with identical labels
  collapsed (city vs district "Paris, Île-de-France, France").
- 2026-12-08 — Bundle 514 kB (175 kB gz): react-dom, astronomy-engine, zod (362 kB src),
  temporal-polyfill. M7 candidate: `zod/mini`. Cesium will be lazy (M5).
- 2026-12-08 — e2e: 8 specs, APIs routed to fixtures; `reuseExistingServer: false` (a reused
  preview server once served a stale build). Chromium for @playwright/test installed
  (~/.cache/ms-playwright/chromium-1255).

- 2026-12-08 — /simplify (4 reviewers) applied: shared `normalizeAngle` (core/geo/angles.ts),
  `DEG2RAD`/`RAD2DEG` from astronomy-engine, `OBSERVER_LIMITS` (core/types.ts) used by URL
  schemas + form, `fetchJson(fetchFn, url, schema, signal)` validates with zod (providers no
  longer repeat it), shared `providers/testing/stubFetch.ts`, `Place.detail` (label never empty),
  `useTimeZone()` hook, `setInstantToNow` action, MoonResults memoises rise/set on the local-day
  bounds only (≈95 % of its compute), `cached()` doesn't wait for the IndexedDB write, shared CSS
  `.groupTitle/.field/.hint` in controls.module.css. Skipped: describeError's 'aborted' case
  (defensive, 2 lines); the extra `SearchHourAngle` in moonEvents (~32 µs).
- 2026-12-08 — /code-review (high) fixes: store keeps observers rounded to URL precision
  (`roundObserver`: 5 dp, whole m) so store = URL = form; `elevationKnown` is part of UrlState
  (no `elev` in the URL while unknown; sea level meanwhile; footnote says so) — replaces the
  `initialNeedsElevation` side channel; a late elevation answer is dropped if the observer
  object changed (identity check); CoordinatesForm remounts only on lat/lon change and untouched
  fields follow the store; LMT offsets formatted with seconds (UTC+0:09:21); no "−0°" Dec; DST
  note tied to instant + zone; note for years > 9999. e2e split per feature (app/place/timeline/
  moon specs + e2e/support.ts fixtures: stubbed APIs + console-error guard with allow-list).
- 2026-12-08 — Review said RA/Dec should not be refracted. Kept the APPROVED plan
  (M1-plan Task 3: "RA/Dec reported = refracted ones when refraction on (matches Horizons
  r-apparent)"); fixed the docstring and added the missing test: refracted RA/Dec vs Horizons
  < 1′ on all refracted rows above the horizon. Rise/set always use standard refraction by
  design (M1-design.md) even with the toggle off — reviewer flagged vs CLAUDE.md wording.
- 2026-12-08 — Features import the store from src/app (CLAUDE.md puts the store in app/ and says
  features talk via the store, but also "app → features"). Kept; ask user to settle wording.
- 2026-12-08 — Distance "blocker" RESOLVED (user picked option b: keep 1e-4, better ephemeris).
  Trying it showed Meeus AND ELP/MPP02 (astronomia) had the same ±35 km residuals → root cause
  was the fixture, not the library: Horizons observer-table "delta" is light-time corrected in
  the barycentric frame (Earth moves ~40 km in the Moon's 1.3 s light time). Proof: delta =
  VECTORS RG with VEC_CORR=LT exactly; VEC_CORR=NONE RG = our value ± 0.06 km (with ELP).
  My earlier "library lunar series" diagnosis was WRONG (astronomy-engine geocentric error is
  ~10 km, not ~41). Fix: fixture script also fetches geometric RG (VECTORS, VEC_CORR=NONE) →
  fields `lightTimeRangeKm` + `geometricRangeKm`; test compares geometric at unchanged 1e-4.
  astronomy-engine alone: max 13.8 km (3.9e-5). astronomia added for the trial, then removed
  (not needed; CLAUDE.md "Moon position only from astronomy-engine" holds). Existing fixture
  values unchanged on regeneration (verified). M1 commit amended, pushed to origin/main.

## Open issues / to tell the user

- Context7 needs `/mcp` authorization; new session needed for plugin skills to appear.
- Open-Meteo free API is non-commercial only (matters for M7).
- Push: ea4e4b2 + 8bb91f4 on `main`, and the `m3-time-slider` branch, wait for the user's OK.
- fps / scrub smoothness must be checked on a real laptop (headless is software GL).
- `@types/geojson` question from the redesign still open.
- `instructions.md` is the user's file: never reformatted, never committed.

## M2 log

- 2026-12-09 — Plan approved ("ok go"). Task 1 spike done (spike files deleted):
  - `maplibre-gl` ^6.21.0, `geographiclib-geodesic` 2.2.0 (exact) installed.
  - GeographicLib: `import { Geodesic } from 'geographiclib-geodesic'` works as-is in Vitest
    (Node), under tsconfig.core, and in the Vite bundle — no interop config needed.
  - MapLibre 6 + Vite 8: official recipe works in build+preview AND dev:
    `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'; setWorkerUrl(workerUrl)`
    - `import 'maplibre-gl/dist/maplibre-gl.css'`. Worker emitted as `assets/maplibre-gl-worker-*.js`
      (module worker in dev). Headless Chromium (Playwright) has WebGL2 → map renders in e2e.
  - Attribution control text: "MapLibre | OpenFreeMap © OpenMapTiles Data from OpenStreetMap".
  - OpenFreeMap `dark` style references a missing sprite image `wood-pattern` → console WARNING
    (not error). Fix in Task 5: `map.setMissingStyleImageResolver(id => map.addImage(id,
{width:1,height:1,data:new Uint8Array(4)}))`.
  - e2e tsconfig has no DOM lib: use string expressions in `page.evaluate`.
- Task 2 done: `src/core/geo/geodesic.ts` (`geodesicPath`, `geodesicDistanceM`, `GeoPoint`),
  24 tests incl. 5 GeographicLib reference cases (literals rounded to doubles for ESLint
  no-loss-of-precision), default segment 10 km, RangeError on bad length/segment. Core cov 100 %.
  `geodesicPath` copies only lat/lon of the start (an Observer's elevationM must not leak in).
- Task 3 done: `PhaseDisk` + `lookUpElevation` moved to `features/shared` (git mv);
  `features/shared/moonSky.ts` = `useMoonSky()` over a module-level last-call memo
  (`memoizeLast`), day events memoised separately on local-day bounds. Unit + e2e unchanged.
- Task 4 done: `features/map2d/mapData.ts` (`directionLines`, `toFeatureCollection`,
  `lineLengthForView`). Deviation: own `DirectionFeatureCollection` type instead of the global
  `GeoJSON` namespace (`@types/geojson` is transitive only under pnpm; no new package). Tests
  build `MoonSky` from core directly (store needs `window`). Paris 2026-12-23 labels
  "Moonset 08:26" / "Moonrise 15:56" CET (Horizons 08:27 / 15:57).
- Tasks 5–6 done (map UI + layout + e2e). Files in `features/map2d`: `directions.ts` (labels;
  kept free of GeographicLib so the eager legend stays light), `mapData.ts` (geometry),
  `mapStyle.ts`, `MapMarker.tsx` (React portal into a MapLibre marker; classes via Marker
  `className` option, a11y on React children — React Compiler lint forbids mutating the element),
  `MoonMap.tsx` (lazy), `MapPanel.tsx` (eager: lazy + Suspense + error boundary + legend),
  `MapLegend.tsx`. Core gained `geodesicDestination`.
  - Deviation: `lineLengthForView(observer, corners)` → `viewLengths(observer, bounds)` returning
    `{ lengthM, labelDistanceM }`. Lines go 1.5× past the farthest corner, so their real tips are
    always off-screen; the phase disk and rise/set labels sit at 70 % of the way to the nearest
    view edge instead ("visible tip").
  - `flyTo` non-essential already honours prefers-reduced-motion (checked in MapLibre source) → no
    own matchMedia. Default attribution control is responsive (compact < 640 px after a move).
  - Constructor failure reported via `setTimeout` (react-hooks/set-state-in-effect).
  - e2e: `stubbedApis` routes the OpenFreeMap style to a background-only stub; any other
    tiles.openfreemap.org request fails the test. `map.spec.ts`: render, click, drag (one elevation
    lookup per move), search recentres, failing style. Mutation-checked the recentring logic.
  - Dev mode: first lazy MapLibre load can take > 4 s (on-the-fly transforms); prod is fast.
- Task 7 done (2026-12-09):
  - Bundle: initial 520.5 kB / 177.2 kB gz (M1 175); map chunk 1,114 kB / 309.9 kB gz + CSS
    72 kB + worker 524 kB. Screenshots (headless script against prod preview, real tiles, zero
    console errors, no horizontal overflow) in `docs/screenshots/M2/`.
  - Mobile overflow (pre-existing M1 bug, found via M2 screenshots): PlaceSearch input `width: 0`
    - `minmax(0, 1fr)` tracks in `App.module.css`.
  - /simplify (4 agents) applied: pure `moonSkyAt` in `shared/moonSkyAt.ts` (test helper calls
    it; no copy); `GeoPoint` in `core/types.ts` (`Observer extends GeoPoint`); `formatBearing` +
    `EVENT_NAMES` in format.ts; one `MAP_UNAVAILABLE` message; no `useCallback`, no unused
    `anchor`; adaptive point spacing (≤ 200 segments). Skipped: rethrow-to-boundary (React 19
    would log it), `@types/geojson` (needs user approval), memo split / length bucketing
    (→ M3 slider), colour tokens/CSS composes (glass redesign replaces styling).
  - /code-review fixed: double-click no longer zooms (click sets observer; same-spot click is a
    no-op); clicks on markers ignored; only pre-load non-tile errors are fatal, tile errors →
    "Part of the map couldn't be loaded."; recentre on every external move via store counter
    `externalMoves` (even same place again); map locked north-up/flat (label placement uses
    axis-aligned bounds); paths cut at Mercator ±85.05°; core geodesic API in **km** (CLAUDE.md
    units rule) — `geodesicPath(start, az, lengthKm, {maxSegmentKm})`, `geodesicDestination`,
    `geodesicDistanceKm`; `maxSegmentKm` must be finite. Skipped: stale map state on Fast
    Refresh (dev only).
  - Final: typecheck ✓, ESLint ✓, Prettier ✓ except the user's edited `instructions.md` (left
    untouched, not committed), unit 370 ✓ (core cov 100 %), build ✓, e2e 16 ✓.

## Glass redesign log (brief: `instructions.md`)

- 2026-12-09: proposal `docs/plans/redesign-proposal.md` approved with "ok" = every
  recommendation: NASA SVS 5587 frame; placeholders for unbuilt features (disabled controls with
  a reason, empty-state cards); one core exception `moonApparentDiameterDeg` (TDD); units =
  metric/imperial in localStorage, not URL; zoom + locate + static north mark (no compass:
  north-up); "2–3 blurred layers" read as depths; reduced motion = no animated blur/position;
  sentence case kept; original brief restored to `docs/brief.md` (CLAUDE.md pointer updated);
  panel state not in URL. `@types/geojson` question had no recommendation: NOT added (still open).
- Built:
  - tokens in `styles/global.css`; `features/shared/GlassPanel` (`@supports` +
    reduced-transparency fallbacks), `Card` (per-card error boundary keyed on inputs), `icons`;
  - `app/MoonBackdrop` (picture + srcset, AVIF/WebP, LQIP placeholder, overlay);
  - `app/SettingsPanel` (aside, `<Activity>`, rail, focus handling, ResizeObserver → store
    `mapInsetLeft`) and `app/SettingsSheet` (`<dialog>` + fixed solid bar);
  - `features/settings/ViewOptions`;
  - Moon cards: `PositionCard` + `SkyDial`, `PhaseCard`, `EventsCard`, `DistanceCard`;
    `WeatherCard` / `TimelineCard` show empty states;
  - map2d: `MapControls`, camera padding from the inset, labels placed in the padded (visible)
    bounds, legend top-left beside the panel.
- Background: frame 664 (28 Jan 2026 15:00 UT, 77 % waxing) cropped with ImageMagick (script was
  in the scratchpad; parameters are recorded in `ASSETS.md`).
- Checks:
  - Contrast: script on real screenshots, 975 text boxes, lowest 5.6:1. Fixed along the way: the
    sky dial letters (regolith → moonlight).
  - Frame-time smoke check: 15–20 fps headless (software GL, not meaningful); the user must
    check on a laptop.
- /code-review (medium) fixed:
  - padding easeTo vs recentre flyTo interrupting each other (padding waits for moveend; the
    flight carries the padding; e2e added);
  - the sheet closing on a drag that ends outside it;
  - negative elevations ("below sea level", U+2212 minus sign);
  - a feet rounding hint.

  Fixed on 2026-12-09 after the user's "fix bug": the settings remounted when crossing 768 px. They
  now render once through a portal into a node that `SettingsPanel` or `SettingsSheet` hosts
  (`app/useSettingsSlot.ts`). `<Activity>` was replaced by `hidden`. The e2e test was confirmed
  failing on the old code.

- Audit: `docs/plans/redesign-audit.md`. Screenshots: `docs/screenshots/redesign/`.
- Final: typecheck ✓, ESLint ✓, Prettier ✓ (except the user's `instructions.md`), unit 381 ✓,
  e2e 21 ✓, build ✓. One commit, not pushed (push not part of this brief: ask the user).

## M3 log

- 2026-12-09: the user said "by continue i mean continue the milestone" and was away, so no
  questions. Design and plan written as Claude's calls (marked _(my call)_), on a branch.
- Core (test-first, 100 % coverage):
  - `core/astro/track.ts` `moonTrack(observer, start, end, stepMinutes, {refraction})`, at most
    5000 samples, the last sample on `end`;
  - `core/time/window.ts` `timeWindow` (6 h blocks at local 0/6/12/18, day, Monday-aligned
    week), `adjacentWindowInstant` (wall-clock shift, keeps the local time), `localTicks`
    (each day's real start is its 00:00 tick, so a midnight gap gives 01:00);
  - `core/time/zone.ts` exports `toZoned`, `fromZoned`, `resolveWallTime`.
  - Test zones: Paris (23 h / 25 h days), Santiago (midnight gap), Athens, Lord Howe (30 min
    shift), Auckland.
- Features: `shared/moonTrack.ts` (10-entry LRU), `shared/memoizeLast.ts`,
  `timeline/AltitudeChart` (SVG, gutter labels, clip-split solid/dashed line, hover crosshair,
  click to pick), `TimeSlider` (native range, minutes since window start), `AltitudeTable`
  (`<details>`, computed only while open), `chartGeometry.ts`, `useElementWidth.ts`. The sky
  dial draws the day's path, clipped to the horizon; letters outside the rim.
- Layout: timeline is a full-width third row at ≥ 1280 px; Weather spans two rows.
- Bugs fixed with root cause first: Santiago weekly ticks missing 01:00; uneven label thinning;
  slider losing focus on every step (card boundary remounted via `key`; now
  `getDerivedStateFromProps`, test confirmed failing on the old code).
- Contrast fixes: y labels to a gutter, dial letters outside the rim (a mask erased the path at
  rise and set), footer solid (pre-existing 2.2:1 over the photo, never measured before).
- /simplify (4 agents): applied all but a shared `MINUTE_MS`.
- /code-review (medium): 8 findings, all fixed (right-edge click jumping a window, e2e confirmed
  failing without the clamp; slider `max` = whole window; floor offsets; URL flush on
  `pagehide`; stale hover; tables on local ticks; rem gutter; elevation in card inputs).
- Numbers: one slider step ≈ 1.3–1.4 ms React work (median, p95 1.9 ms, production build).
  Contrast 1388 boxes, lowest 5.61:1. Screenshots `docs/screenshots/M3/`, no console errors.
- Final: typecheck ✓, ESLint ✓, Prettier ✓ (except `instructions.md`), unit 412 ✓ (core cov
  100 %), e2e 27 ✓, build ✓. One commit on `m3-time-slider`, not pushed, not merged.

## Next step

M3 approved and merged into `main` (not pushed). Next: the UI refinement pass in
`instructions.md` (user: "please do it everything task NOW"), then M4 (weather + ensemble).
