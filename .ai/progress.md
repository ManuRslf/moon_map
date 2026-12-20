# Progress log — Moon Map

Read this first when resuming. It is the hand-off memory between sessions: current state,
decisions made along the way, open issues, next step. Update it after every task.

## Where things are

- Spec: `docs/brief.md` (user's original brief); `instructions.md` = current task (UI refinement pass). Project rules: `CLAUDE.md`.
- Milestone docs: `docs/plans/M1-design.md` (approved design), `docs/plans/M1-plan.md` (tasks).
- Remote: https://github.com/ManuRslf/moon_map.git (public), branch `main`, tracking `origin/main`.
  Remote started with one commit (README "# moon_map").

## Current status

**Task:** M4 (weather, clouds in the verdict and on the map, "Move the Moon") is finished and
merged into local `main` (acea4bd), the user's choice on 2026-12-19; not pushed. Everything up to
the Alps alignments is also on GitHub. Next milestone: M5 (3D view).

Earlier: UI refinement, rounds 1–3 (brief: `instructions.md`, then the user's feedback; see
the round 2 and round 3 logs), merged into `main`.

| Refinement task (refinement-plan.md)               | Status              |
| -------------------------------------------------- | ------------------- |
| Design doc + plan                                  | done (not reviewed) |
| 1 core `sunAltitude`, `skyOf` (TDD)                | done                |
| 2 verdict rules + next good time                   | done (now in core)  |
| 3 moonlight strength                               | done                |
| 4 tooltips (`Tip`, `Term`, `IconButton`)           | done                |
| 5 glass buttons                                    | done                |
| 6 store: panels, timelineExpanded                  | done                |
| 7 panels (Verdict, Moon, Location, Time)           | done                |
| 8 settings (drawers, switches, About)              | done                |
| 9 timeline in the settings, Expand to a dock       | done                |
| 10 moonlight on the glass                          | done                |
| 11 layout                                          | done                |
| 12 e2e, screenshots, /simplify, /code-review, docs | done                |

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
- fps / scrub smoothness must be checked on a real laptop (headless is software GL).
- `@types/geojson` question from the redesign still open.
- `instructions.md` is the user's file: never reformatted, never committed.
- Refinement calls for the user to check: the four open questions (my answers in
  refinement-design.md); credits moved to About (brief) vs CLAUDE.md "attribution wherever the
  data appears": kept on the map (MapLibre control) and under search results, but the
  elevation (Open-Meteo) and the place name (Photon) in the Location panel now have no credit
  beside them; "remove the large placeholder coordinates" read as "hide them in the Manual
  location drawer"; the elevation lookup error shows only inside that drawer.
- Round 3 for the user: the time pill shows no year (a link to 2030 reads like this year);
  the dev server is on the LAN whenever it runs; with a two-line verdict the card and panels
  start lower (the grid's top row is the headline's height); tooltips after Esc not checked in
  Safari.
- Verdict search: scrubbing backward, or through a stretch with no good time (midnight sun),
  repeats the 30-day search on each new 10-minute mark (≈ 0.7–2.5 ms desktop). Fine on a laptop;
  check on a phone.
- Two older notes for M4 were not in its approved plan and are not done: cross-checking the time
  zone with Open-Meteo (`timezone=auto`), and twilight shading on the altitude chart.
- README rewritten for visitors when the repository went public (2026-12-20). The step-by-step
  demos are in `docs/demo.md` (add each new milestone's there), accuracy in `docs/accuracy.md`.
  Never commit private details: no local network address, no email, no personal remarks.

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

- 2026-12-09: the user asked to continue the milestone without stopping, so no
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

## UI refinement log

- 2026-12-09, branch `ui-refinement`. Brief: compact settings, less text, unified panels, a
  viewing verdict, moonlight on the glass.
- Core (test-first, 100 % coverage): `core/astro/sun.ts` (`sunAltitude`, `skyOf`: day above
  −0.833°, twilight to −6°, night) and `core/astro/viewing.ts` (`viewingQuality`: poor below 5°
  or under 10 % lit; great outside daylight at ≥ 15° and ≥ 50 % lit; `nextGoodTime`: hourly then
  10-minute search over 30 days, great first, else good outside daylight). The fallback-to-good
  test uses a real case found by search: 66° S 140° E from 2026-12-09 → 2027-01-01 14:20 UTC.
- Features: `shared/Panel` + `ComputeBoundary` (one boundary for panels, timeline, moonlight),
  `panelTitles.ts`, `Tip` / `Term` / `IconButton` (Popover API, 600 ms hover, instant on focus,
  tap for terms), `terms.ts`, `moonGlow.ts`; `verdict/` (panel + scrub cache);
  `moon/MoonPanel` (merges the four Moon cards); `place/LocationPanel`; `timeline/TimePanel`;
  `settings/PanelToggles`, `About`; the timeline renders once and moves between the settings
  and a dock below the map (`useHostSlot`, `TimelinePlacement`). WeatherCard removed.
- Bugs, root cause first: the chart stayed wide after Expand → Collapse (grid min-content fed
  back the SVG's width: `minmax(0, 1fr)`); stale dev-server module (`touch`); label thinning at
  narrow widths (first label now centred like the rest).
- /simplify (4 agents): applied the shared panel titles, `IconButton`, Sun in the shared sky,
  Day-view events reuse, verdict search to core, shared formatters, duplicate CSS (bars,
  disclosure links, radius, title, dead shadow), no blur on buttons inside glass, rounded
  moonlight variables, e2e `panelToggle`. Skipped: `contain: inline-size` instead of the
  `minmax(0, 1fr)` grids (the latter is the general guard against wide children); renaming the
  panel switches; zod for `parsePanels`; `directionWord` via `compassPoint`; a shared trig helper.
- /code-review (medium): fixed Timeline and moonlight outside any error boundary; the scrub cache
  reusing a "good" fallback answer for a later start (now only great answers); the Elevation
  term inside its label (tap opened the keyboard); focus lost when closing the dock with the
  settings collapsed (e2e added); "only 5°" for 4.6°. Skipped: `instructions.md` formatting (the
  user's file); attribution beside elevation and place name (listed for the user); backward
  scrub cache misses (listed).
- Numbers: contrast 1271 boxes, lowest 5.87:1 (every drawer, panel and the dock open; the
  script now hides underlines with the text). Bundle 190 kB JS gz, 6.8 kB CSS. Screenshots
  `docs/screenshots/refinement/`, no console errors.
- Final: typecheck ✓, ESLint ✓, Prettier ✓ (except `instructions.md`), unit 438 ✓ (core 100 %),
  e2e 32 ✓, build ✓.

## UI refinement round 2 log

- 2026-12-10, same branch, second commit. Design: `docs/plans/refinement-2-design.md` (user:
  "go with A", icons from an open-source pack, no outline box on buttons, rename Settings + a
  gear menu top right for customization, iPad date/time overlap).
- Done: verdict strip + one "Moon over {place}" panel (Location/Time rows in More details);
  moonlight glow on the map; Phosphor duotone icons (`@phosphor-icons/react` 2.1.10, installed
  at the user's request); 32 px boxless buttons; left panel renamed **Place and time**
  (`PlaceTimePanel`/`PlaceTimeSheet`, phone bar button "Change place and time"); **Settings**
  gear popover (`app/SettingsMenu.tsx`): Panels (verdict shown, Moon open, wide timeline),
  Effects (moonlight), View/Layers/Refraction/Units, About. `showVerdict`/`moonlight` persisted
  (`moon-map:verdict`, `moon-map:moonlight`).
- Bugs, root cause first: iPad date/time overlap (WebKit iOS native date/time controls ignore
  `width: 100%`; fix: `minmax(0, …)` grid + `appearance: none` under
  `@supports (-webkit-touch-callout: none)`, Now moved beside the heading). **Not reproducible
  here: the user must confirm on the iPad.** Gear rendered below the map (`.button`'s
  `position: relative` won over composes: own positioned wrapper). Tooltip `showPopover` during
  the menu's Esc close (focus restored to the gear opened its tip mid-operation: open on the next
  task). From /code-review: phone notice under the gear (fixed, e2e). Found while checking it:
  a long place name in the Moon title widened the page on phones (`flex: none`; fixed, e2e,
  test seen failing without the fix).
- /code-review (medium) skipped: two "Now" buttons in Place and time (pre-existing); same
  sidebar icon for show/collapse (convention); no migration of round-1 `verdict:false` (never
  deployed).
- Numbers: contrast 1963 boxes, lowest 5.95:1 (menu states added; the script now treats an open
  popover as an overlay). Bundle 202 kB JS gz (+12 kB, ~10 kB is Phosphor shipping all six
  weights per icon: trim in M7), 7.0 kB CSS. Screenshots `docs/screenshots/refinement-2/`.
- Final: typecheck ✓, ESLint ✓, Prettier ✓ (except `instructions.md`), unit 438 ✓ (core
  100 %), e2e 34 ✓ (run against the watch build with a scratch config that skips Vite's lock,
  so the iPad server could stay up; earlier full run with `pnpm e2e` 32/33 before the last
  fixes).
- LAN: `vite build --watch` + `pnpm preview --host 0.0.0.0 --port 4175` serve
  the app to the iPad over the local network (Vite 8 refuses a second dev server; geolocation needs
  HTTPS).

## UI refinement round 3 log (map first)

- 2026-12-11, same branch, third commit. From the user's mock: full-screen map, a place pill
  and a time pill top left (user picked "b": two pills), the verdict as a headline, a short
  Moon card with "Show more", the gear top right; on phones the card at the bottom, the place
  panel from the top, the time panel from the bottom (map stays visible while scrubbing).
- Built: `app/TopBar`, `PillPanel` (+ `Scrim`: a tap on the map only closes the panel),
  `MoonCard`, `panels.ts` (names, labels, ids), `overlay.module.css` (shared slot/header/body);
  `features/moon/MoonGlance`, `MoonPhaseDisk`; `MoonPanel` → `MoonDetails`, `MapLegend` →
  `MapKey` (in the card). Camera padding: each cover reports itself (`useMapCover(side)`,
  `data-map-cover`), the store keeps `mapCovers`, readers derive `selectMapPadding` (with
  `useShallow`). Removed: Place and time panel, rail, phone bar and sheet, timeline dock,
  `panels`/`timelineExpanded`/`mapInsetLeft` state, the Moon photo background (and its credit).
- Calls (rulings in the plan ledger): time pill "Thu 24 Dec, 21:00", weekday dropped when the
  bar is under 22rem; pills sized by content, the headline takes the rest; the card steps aside
  under an open panel on desktop too; the top cover is the pills row only (a two-line verdict
  doesn't move the map).
- Bugs, root cause first: Esc in the place search emptied it (Chrome's own Esc on
  `type=search`, same keypress as closing: the panel takes the key); `checkVisibility()`
  missing before Safari/iPadOS 17.4 broke all padding (now `getClientRects()`); the skip link
  went nowhere while a panel hid the card (closes panels first). Each with an e2e seen failing.
- /simplify (4 reviewers) and /code-review (medium): applied as above; skipped and why in the
  final message and the ledger (CSS-variable cover sides, shared ResizeObserver, "Panels"
  legend copy, year on the pill, `host: true`, old `moon-map:panels` key).
- Numbers: contrast 328 boxes over 14 states, lowest 8.28:1 (ring-median method, script run in
  the page). Bundle 198 kB JS gz (was 202), 6.3 kB CSS (was 7.0). Unit 444, e2e 38.
  Screenshots `docs/screenshots/refinement-3/`.
- LAN: `vite.config.ts` has `server.host`/`preview.host: true` (the user asked); `pnpm dev`
  serves http://<LAN IP>:5173 to the iPad.

- Final review (fresh reviewer) fixes, each with a failing e2e test first: phone sheet/card height
  caps restored (slot placement now only in App.module.css: a composed module re-emitted after the
  overrides); map no longer lurches when a panel opens (padding settles on the next frame); map
  last in tab order (map panel z-index 0); a tap opens a panel without focusing a field (iPad
  calendar); the Moon card steps aside whenever a panel is open (phone place panel was 0 px tall
  with the card grown). Deferred minors: phone sheet slider below the fold, sticky pill hover on
  iPad, scrim touch-action, phone notices under the place panel, weekday hidden from readers.
  Unit 444, e2e 43.

## Alps alignments log

- 2026-12-17. Map highlight when the Moon lines up with an Alpine summit in direct line of
  sight, a heat map of the day's alignments (on by default, a switch in Settings › Map), an
  edge arrow when zoomed in, and "How close" (Close 1°, Around 3° default, Nearby 6°; heat
  fades at 2×).
- Data: 46,411 named summits (OSM via Overpass, `pnpm data:alps-peaks`, 1.3 MB / 499 kB gz,
  lazy) + 38 one-degree cells (`alpsCells.json`, 475 B, in the entry) that decide "out of
  range" before anything loads. Terrain: AWS Terrain Tiles (Terrarium PNG) through
  `providers/terrain` (binary PNG, so size and decode checks instead of zod; `ProviderError`s;
  IndexedDB cache, a year).
- Engine: worker (`features/alps/alps.worker.ts`) runs `placeSummits` → `moonTrack` →
  `dayCandidates` → `createSightRun`; the main thread fetches tiles (6 at a time). Sight lines:
  zoom 12 → 8 by distance, Earth curvature + refraction (k = 0.13), eye on max(URL elevation,
  DEM) + 1.7 m, ±30 m terrain error ramped in over 5 km (borderline = "may be hidden"), crown
  rule (the summit's own top within 300 m never hides it), early exit at the first ridge that
  surely hides it, tiles asked two zoom bands at a time (`tilesAlong`: every tile a segment may
  read). The runner reads the ground under the observer first and places summits from there.
- Calls (rulings in the plan ledger, listed in the final message): mayReach in `reach.ts`
  (GeographicLib out of the entry chunk); crown rule; two-band tile lookahead; arrow framing in
  the free map (credits excluded).
- Numbers: first visit (prod, real tiles) Zermatt 2.5–3.0 s, Saas-Fee 2.5–4.0 s, Geneva
  3.3–6.1 s, Lyon 5.1–6.0 s (budget 3 s: met in the Alps on good runs, missed farther out; S3
  us-east-1 latency 0.4–1.7 s a round), 7–22 tiles, ≤ 2.8 MB; revisit 0.3–1.5 s. Entry +3.6 kB gz.
  Screenshots `docs/screenshots/alps/`.
- To tell the user: summits file 499 kB gz (over the 400 kB mark); terrain error model and
  crown rule are judgement calls; the near field assumes a clear view (no buildings/trees);
  verbatim terrain credits make the phone credit line 6 lines until the first pan (offer: short
  credit + full text in About); pnpm relinked node_modules once (temporary base worktree): the
  dev server may need a restart.

- 2026-12-18. Summit names on the heat spots (user request): `alps-names` symbol layer on the
  same source, on top of every layer, strongest pass wins collisions (`symbol-sort-key`), the
  summit with the HTML marker left out; only when the style has glyphs (the e2e stub has none).
- Final review (fresh Opus): fixed "Moon behind" judged only at the nearest pass (it dropped
  passes on the summit's lower side): `closestApproach(track, target, inFront)` now takes the
  nearest pass while the Moon is in front. Moved `ALPS_CREDITS` to `features/shared/alpsCredits.ts`
  (features don't import each other). Deferred minors: no test that switching off stops tile
  requests; a failed round's other tiles still download.

## M4 log

- 2026-12-19. Branch `m4-weather`. Design `docs/plans/M4-design.md` (approved in chat, with the
  user's adjustments), plan `docs/plans/M4-plan.md` (waits for the user's OK). Icons restyled on
  this branch, not committed: Phosphor bold for actions, solid for things (duotone tiled plus,
  minus, cross and check); "Use my location" is a target; unused icons removed. 574 unit and 51
  e2e pass.
- Open-Meteo quota, measured: 600 calls a minute; a grid point costs 1 for up to 16 days, the 51
  runs of one place 5.8. Its own MapLibre layer is GPL-2.0: not used.
- All 11 tasks done natively. What the user asked for beyond the weather itself: clouds that read as
  clouds (drawn shapes, forecast amount), the verdict centred on laptops, its green/amber/red
  arrow, the "Move the Moon" button (dragging moves time), better icons.
- Verdict limits (user's choice): 60% of the 51 runs clear → up, under 30% → down, else sideways;
  a run is clear under 30% cloud. Past or beyond the forecast: "clouds not known yet", never red
  for that.
- Clouds on the map: `core/weather/lattice.ts` picks at most 80 world-fixed points, so panning
  reuses answers; `cloudTexture.ts` ranks noise so that c% cloud paints c% of the map (checked
  within 3 points); drawn in `clouds.worker.ts`. A running grid request is never cancelled by a
  moving map: Open-Meteo counts every point asked for, so the same ones were paid twice.
- Cloud look, second version (user: "too bright and too flat"): the light was computed backwards
  (slopes facing the upper left were dark), which the eye reads as flat. `relief()` now lights
  large and small shapes from the upper left, in dark tones (`SHADE`, `LIT`), the same at every zoom.
- Final review (fresh Opus): fixed, each with a test that failed first: the dragged Moon could stay
  where the Moon isn't; time leapt 13–18 h in the tropics (`timeAtAzimuth` now returns null out of
  reach); a fast clock turned a 429 into a request loop (298 requests in 30 s); the quota hold is now
  shared by map and place; the old hour's clouds stayed while a new place loaded; a false clear band
  when fully zoomed out; no clouds centred on exactly 180°; failed map clouds never retried; daylight
  headline ignored the clouds; a failed drawing stopped the clouds.
- Deferred minors: a forecast can be up to 6 h old (3 h in the cache, then 3 h on screen; the run time
  is shown); the Moon slider has no Home/End and its value falls with ArrowRight in the southern
  hemisphere; expired IndexedDB entries are never deleted.
- `?? 0` in the pixel loops replaced with explained `!`: a shared checked reader made the drawing
  4× slower (measured 83 → 309 ms).
- Branch coverage of `src/core` had slipped to 87.9% (short since the Alps milestone, where
  `test:cov` wasn't run): back to 96.9%, threshold untouched. Run `pnpm test:cov`, not only
  `pnpm test`, before a milestone commit.
- e2e: `support.ts` stubs the weather and fails any Open-Meteo call without a stub.

## Next step

M5 (3D view): brainstorm the scope first, on a new branch. Push M4 when the user asks. M5
needs a Cesium ion token in `.env` (restricted by domain).
