# M4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The verdict, timeline and map show the cloud forecast with its uncertainty, and the Moon can be dragged on the map to change the time.

**Architecture:** Pure weather maths in `src/core/weather` (time is a parameter); one `WeatherProvider`; `features/weather` feeds the store; the verdict, card, timeline and map read the store. Cloud pixels are drawn in a worker from grid points and shown as one raster layer.

**Tech Stack:** existing only. No new dependency.

**Spec:** [M4-design.md](M4-design.md)

## Global Constraints

- CLAUDE.md applies: core has no DOM, fetch or `Date.now()`; every response is zod-parsed; failures are `ProviderError`.
- Clear sky = cloud cover < 30%. Green at chance ≥ 0.6; red at chance < 0.3.
- Range = 10th to 90th percentile of the runs; middle = median.
- Models: `ecmwf_ifs025` (51 runs), `ecmwf_ifs025_ensemble_mean`, `ecmwf_ifs`. Ask `forecast_days=16`, `timeformat=unixtime`, `timezone=GMT`.
- Cache: 3 h. Map: at most 80 points a view, lattice zoom at most 10.
- No data for an hour → `null` → "No forecast available". Never extrapolate.
- Credit "Weather data by Open-Meteo.com (CC BY 4.0), ECMWF" in About, on the map while clouds show, and in the card's weather rows.
- Context7 before any MapLibre or Open-Meteo API. Work on branch `m4-weather`; one commit at the end (CLAUDE.md), so tasks end at green tests, not commits.
- e2e: stub `api.open-meteo.com/v1/forecast`, `ensemble-api.open-meteo.com/**` and both `meta.json`; an unstubbed Open-Meteo request fails the test.

## Review Focus

1. The instant is past, or after the last forecast hour: amber or the Moon's own red, "clouds not known yet", no cloud layer, no exception.
2. The place changes while its weather loads: the old place's clouds never appear for the new one.
3. A 429 mid-pan: no request before the reset, existing clouds stay, no console error from us.
4. The view crosses 180° longitude, or shows latitudes above 85°: clouds stay continuous, no invalid request.
5. Dragging the Moon where it passes near overhead (tropics) or for several turns: time never jumps by half a day.

---

### Task 1: Cloud statistics

**Files:** Create `src/core/weather/types.ts`, `src/core/weather/clouds.ts`, `clouds.test.ts`

**Interfaces — Produces:**

- `interface PlaceForecast { hours: readonly number[] /* ms */; members: readonly (readonly (number | null)[])[]; layers: { low; mid; high; rainMm; visibilityM: readonly (number | null)[] } /* each on hours */; runAt: Date; layersRunAt: Date }`
- `cloudsAt(forecast, time: Date): Clouds | null` with `Clouds { clearChance: number; median: number; low10: number; high90: number }`
- `layersAt(forecast, time: Date): Layers | null`
- `CLEAR_BELOW = 30`

- [ ] **Step 1: Failing tests:** members `[0, 29, 30, 100]` → `clearChance` 0.5; 51 members `0..50` → median 25, `low10` 5, `high90` 45; nearest hour wins (21:29 → 21:00, 21:30 → 22:00); null before the first hour minus 30 min, after the last plus 30 min, and for an hour whose members are all null; null members are left out of the share.
- [ ] **Step 2:** `pnpm vitest run src/core/weather` → FAIL, module not found.
- [ ] **Step 3:** Implement. Percentile = nearest rank.
- [ ] **Step 4:** Same command → PASS.

### Task 2: Verdict and next good time

**Files:** Modify `src/core/astro/viewing.ts`, `viewing.test.ts`; create `src/core/weather/verdict.ts`, `verdict.test.ts`

**Interfaces:**

- Consumes: `Clouds` (Task 1), `viewingQuality`.
- Produces: `type Outlook = 'up' | 'side' | 'down'`; `outlookOf(quality: ViewingQuality, clouds: Clouds | null): { outlook: Outlook; because: 'moon' | 'clouds' | 'daylight' | 'unknown' | null }`
- Produces: `nextGoodTime(observer, from, refraction, clearAt?: (time: Date) => boolean | null): (GoodTime & { clouds: 'clear' | 'unknown' }) | null`. `true` = chance ≥ 0.6, `false` = skip, `null` = no forecast. Without `clearAt` every hour counts as unknown: today's results.

- [ ] **Step 1: Failing tests** for `outlookOf`: great + 0.6 → up; great + 0.59 → side/clouds; great + 0.3 → side; great + 0.29 → down/clouds; poor + 1.0 → down/moon; good in daylight + 1.0 → side/daylight; great + null → side/unknown.
- [ ] **Step 2: Failing tests** for `nextGoodTime`: existing cases unchanged; a cloudy first great night is skipped for the next clear one; a clear good time inside the forecast beats a great one after it; all cloudy → the first time past the forecast, `clouds: 'unknown'`.
- [ ] **Step 3:** Run both files → FAIL. **Step 4:** Implement → PASS.

### Task 3: Weather provider

**Files:** Create `src/providers/weather/WeatherProvider.ts`, `openMeteoWeather.ts`, `openMeteoWeather.test.ts`, `fixtures/`; modify `src/providers/errors.ts`, `http.ts`, `src/app/services.ts`

**Interfaces — Produces:**

- `interface WeatherProvider { placeForecast(lat, lon, signal?): Promise<PlaceForecast>; cloudGrid(points: readonly LatticePoint[], signal?): Promise<Map<string, CloudSeries>> }`, `LatticePoint { id: string; latitude; longitude }`, `CloudSeries { startMs: number; cover: Uint8Array /* 255 = none */ }`
- `ProviderError` gains kind `'rate-limited'` with `retryAt: Date` (from `x-ratelimit-reset`, else `retry-after`, else now + 60 s).

- [ ] **Step 1:** Save one real response per request as a fixture, with its URL beside it.
- [ ] **Step 2: Failing tests:** parses 51 members; a missing variable → `invalid-response`; one point and many points (object or array body) both parse; cached points are not asked again; only missing points are requested; 429 → `rate-limited` with the header's time; abort passes through.
- [ ] **Step 3:** → FAIL. **Step 4:** Implement with `createTtlCache` (3 h, `maxMemory: 2000` for points) → PASS.

### Task 4: Weather in the store

**Files:** Create `src/features/weather/weatherEngine.ts`, `weatherEngine.test.ts`, `Weather.tsx`, `useClouds.ts`; modify `src/app/store.ts`, `App.tsx`

**Interfaces — Produces:** `WeatherState = { status: 'loading' | 'failed' } | { status: 'ready'; forecast: PlaceForecast }`; store `weather`, `setWeather`, `showClouds` (key `moon-map:clouds`, default on), `setShowClouds`; `useClouds(): { status; clouds: Clouds | null; layers: Layers | null }`.

- [ ] **Step 1: Failing tests** (pattern of `alpsEngine.test.ts`): a place move aborts the old request and its late answer is dropped; elevation or time changes fetch nothing; a failure retries on an update ≥ 10 s later; `rate-limited` waits for `retryAt`; a forecast older than 3 h is fetched again.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement → PASS.

### Task 5: The verdict, readable and centred

**Files:** Modify `features/verdict/Verdict.tsx`, `Verdict.module.css`, `verdict.ts`, `verdict.test.ts`, `shared/icons.tsx`, `app/TopBar.module.css`, `App.module.css`, `styles/global.css`; e2e `e2e/verdict.spec.ts`

**Interfaces — Produces:** `verdictText(input): { headline: string; detail: string }`; icons `IconUp`, `IconSide`, `IconDown` (Phosphor `ArrowFatUp/Right/Down`, fill); tokens `--good`, `--unsure`, `--poor` (≥ 3:1 on `--glass-fill-solid`).

- [ ] **Step 1: Failing unit tests** for `verdictText`, one per row of the design's table plus "clouds not known yet".
- [ ] **Step 2: Failing e2e:** at 1280 and 1440 px, `|headline centre − screen centre| ≤ 4 px`; at 1024 px it overlaps no pill; stubbed 90%, 45% and 5% clear chances show the arrow named "Good", "Uncertain", "Poor"; the date button jumps to a clear hour.
- [ ] **Step 3:** → FAIL. **Step 4:** Implement; remove the "Clouds are not included yet" tip → PASS.

### Task 6: Card rows, key and settings

**Files:** Create `features/weather/WeatherDetails.tsx`; modify `map2d/MapKey.tsx`, `app/MoonCard.tsx`, `settings/ViewOptions.tsx`, `settings/About.tsx`, `shared/format.ts`; e2e `e2e/weather.spec.ts`

- [ ] **Step 1: Failing e2e:** key line "Clouds 81% (39–100%)"; "Show more" lists low, mid, high, rain, visibility, "ECMWF" and the run time in local time; a date 20 days ahead and a past date read "No forecast available"; a failed API leaves the Moon, map and alignments working; the Clouds switch is enabled and remembered.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement (units follow the metric/imperial setting) → PASS.

### Task 7: Cloud band on the timeline

**Files:** Modify `timeline/chartGeometry.ts`, `chartGeometry.test.ts`, `AltitudeChart.tsx`, `AltitudeTable.tsx`, `Timeline.tsx`

**Interfaces — Produces:** `cloudBand(frame, forecast): { band: string; middle: string }` (SVG paths; 0% at the plot's bottom, 100% at its top; a gap splits the path).

- [ ] **Step 1: Failing tests:** 0/50/100% land on the bottom, middle and top; a null hour splits the path; a window with no data gives empty paths.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement; add a labelled cloud axis and a "Clouds" column to the table → PASS.

### Task 8: Cloud lattice and texture

**Files:** Create `src/core/weather/lattice.ts`, `cloudTexture.ts` and their tests

**Interfaces — Produces:**

- `latticeFor(view: { west; south; east; north; zoom }): { z: number; points: LatticePoint[]; columns: number; rows: number }`: Web Mercator tile corners at `z = min(10, round(zoom) + 1)`, one extra ring, lowered until ≤ 80 points; ids use the wrapped column.
- `cloudField(size, originWorld, zoom): { level: Uint16Array; light: Int8Array }`: layered gradient noise fixed to the world, `level` = each pixel's rank (0–65535).
- `paintClouds(field, cover: Float32Array, out: Uint8ClampedArray, strength): void`

- [ ] **Step 1: Failing tests:** 1440×900 at zooms 2–14 → ≤ 80 points and the ring encloses the view; panning by one cell keeps all but one column's ids; zoom z ⊂ zoom z+1; crossing 180° gives valid longitudes and unique ids; nothing beyond ±85.06°; uniform cover 0, 30, 70, 100% → painted share within 3 points of it; the same world point has the same level after a pan.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement (B-spline between points, as in the mock-up) → PASS.

### Task 9: Clouds on the map

**Files:** Create `features/map2d/cloudEngine.ts`, `cloudEngine.test.ts`, `clouds.worker.ts`, `CloudLayer.tsx`; modify `MoonMap.tsx`, `mapStyle.ts`; e2e in `weather.spec.ts`

**Interfaces — Consumes:** Task 3 `cloudGrid`, Task 8, `showClouds`. **Produces:** raster layer id `clouds`, inserted before the first symbol layer after the last road.

- [ ] **Step 1:** Context7: MapLibre image or canvas source updates, `raster-fade-duration`.
- [ ] **Step 2: Failing unit tests:** 400 ms after the last move one request goes out; a pan asks only for new points; a new hour asks for nothing and repaints; hidden or out of forecast → no layer; 429 → no request before `retryAt`, the old image stays.
- [ ] **Step 3:** → FAIL. **Step 4:** Implement: field computed in the worker once per view, repaint per hour; no fade with reduced motion → PASS.
- [ ] **Step 5:** e2e: layer present with the stub, absent when switched off. Measure a repaint at 4× CPU throttle: ≤ 50 ms, else report it.

### Task 10: Move the Moon

**Files:** Create `src/core/astro/azimuthTime.ts`, `azimuthTime.test.ts`, `features/map2d/MoonHandle.tsx`; modify `MapControls.tsx`, `MoonMap.tsx`, `MapMarker.tsx`, `shared/icons.tsx`; e2e `e2e/move-moon.spec.ts`

**Interfaces — Produces:** `timeAtAzimuth(track: readonly TrackPoint[], azimuthDeg: number, near: Date): Date`: the time closest to `near` when the Moon has that azimuth, or the closest azimuth if it never does; whole minutes.

- [ ] **Step 1: Failing tests** against `moonPosition`: Geneva, 36 bearings → azimuth within 0.5° of the one asked, time within 13 h of `near`; three full turns in 5° steps → time always moves forward, 3 turns ≈ 3 days ± 3 h; Singapore with the Moon near overhead → consecutive 5° steps within the reachable bearings never jump more than 6 h.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement → PASS.
- [ ] **Step 4: Failing e2e:** the "Move the Moon" button is a toggle (`aria-pressed`); dragging the Moon a quarter turn changes the URL's `t` and the time pill, and moves neither map nor place; touch works on a 390 px screen; the handle is a slider whose arrow keys step 10 minutes; Escape ends it and returns focus.
- [ ] **Step 5:** Implement: 64 px handle, the live time beside it, the camera frames the place and the Moon with the free-rect logic of `AlpsArrow.tsx` → PASS.

### Task 11: Finish the milestone

- [ ] Screenshots to `docs/screenshots/M4/` at 1440, 1280 and 390 px: clear, uncertain, cloudy, no forecast, moving the Moon, icons. Zero console errors.
- [ ] `/simplify`, `/code-review`, fixes test-first.
- [ ] README demo notes and data sources, CLAUDE.md milestone line, `.ai/progress.md`.
- [ ] Full suite green, lint clean (except `instructions.md`), one commit, stop.
