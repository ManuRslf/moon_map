# Progress log — Moon Map

Read this first when resuming. It is the hand-off memory between sessions: current state,
decisions made along the way, open issues, next step. Update it after every task.

## Where things are

- Spec: `instructions.md` (user's original brief). Project rules: `CLAUDE.md`.
- Milestone docs: `docs/plans/M1-design.md` (approved design), `docs/plans/M1-plan.md` (tasks).
- Remote: https://github.com/ManuRslf/moon_map.git (private), branch `main`, tracking `origin/main`.
  Remote started with one commit (README "# moon_map").

## Current status

**Milestone:** M1 — scaffold, core Moon calculations, Horizons tests, minimal UI.
**Execution:** native (main session), user said "start now" (2026-12-08).

| Task (M1-plan.md)                                 | Status |
| ------------------------------------------------- | ------ |
| Design doc + plan                                 | done   |
| 1 Scaffold & tooling                              | done   |
| 2 Horizons fixtures                               | done   |
| 3 moonPosition + compassPoint                     | done   |
| 4 moonIllumination                                | done   |
| 5 Time zones / wall time                          | done   |
| 6 Rise / transit / set                            | done   |
| 7 Providers (cache, Photon, Open-Meteo elevation) | done   |
| 8 App state + URL sync                            | done   |
| 9 UI                                              | done   |
| 10 E2E, browser check, review, commit + push      | done   |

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

## Next step

M1 complete and pushed. Waiting for the user before M2 (brainstorming first). Open questions for
the user: CLAUDE.md wording on refraction toggle vs rise/set, and features importing the store.
