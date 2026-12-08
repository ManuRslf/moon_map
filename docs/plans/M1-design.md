# M1 design — scaffold, core Moon calculations, Horizons tests, minimal UI

Status: approved by the user on 2026-12-08 (proposal in the session; this file writes it down).
Implementation plan: [M1-plan.md](M1-plan.md).

## Intent

First vertical slice of Moon Map: pick a place and a local date/time, get trustworthy Moon
numbers. Everything later (map, 3D, weather, photo planning) builds on the `src/core` astronomy
and time code, so M1 is mostly about making that code provably correct.

## Goals

- Project scaffold: TypeScript strict, React 19, Vite 8, pnpm, Vitest, Playwright, ESLint +
  Prettier, CLAUDE.md, `.env.example`.
- `src/core` (pure TS, test-first):
  - Moon topocentric azimuth/altitude, RA/Dec, distance for an observer (lat, lon, elevation).
  - Refraction as a toggle (off = airless; on = astronomy-engine `"normal"`).
  - Illuminated fraction, phase angle, phase name, waxing/waning — topocentric.
  - Rise / transit / set within the observer's local calendar day, with azimuths.
  - IANA time zone from lat/lon; local wall time ⇄ UTC instant, DST-correct, with explicit
    handling of non-existent (spring-forward) and ambiguous (fall-back) local times.
- Accuracy tests against JPL Horizons: ≥ 5 locations/dates, fixtures committed with the query
  that produced them.
- Providers: `GeocodingProvider` (Photon), `ElevationProvider` (Open-Meteo), TTL cache (memory +
  IndexedDB), zod validation of every response.
- Minimal UI: place search, editable coordinates/elevation, date/time picker in the place's zone,
  refraction toggle, numeric results. State in Zustand, mirrored in URL query params.

## Non-goals (later milestones)

Map (M2), time slider and sky path (M3), weather (M4), 3D (M5), photo planning (M6),
deployment/PWA (M7). No backend.

## Anti-goals

- Any Moon number not computed by astronomy-engine for the actual observer.
- Silently shifting a user's chosen local time across a DST change.
- Loosening a test tolerance to make a failing comparison pass.

## Constraints

- Accuracy target: < 1′ angular error vs Horizons (great-circle separation). astronomy-engine
  itself claims "accurate to within ±1 arcminute", so there is no margin; failures are reported,
  not hidden.
- astronomy-engine treats UT1 = UTC (≤ 0.9 s → ≤ ~13″ in hour angle).
- Horizons rise/transit/set times have 1-minute resolution ("may not be accurate to less than a
  minute"), so event tolerances must include that resolution.
- Photon's public instance is for "very occasional searches" → no search-as-you-type; search on
  submit, cached. (Deviation from the original proposal, flagged to the user.)
- Open-Meteo free tier: non-commercial; attribution link required where its data is shown.
- `typescript` pinned ~6.0 (typescript-eslint supports < 6.1).

## Approaches considered

1. **Moon position via astronomy-engine's documented pipeline** — topocentric equatorial
   coordinates of date for the observer, then horizontal coordinates with optional refraction.
   Little code, uses the library as intended. **Chosen.**
2. Custom vector pipeline from geocentric Moon + observer vectors. More code to get wrong, no
   accuracy gain since the lunar theory is the same.
3. A higher-accuracy ephemeris (JPL DE via WASM/SPICE, ELP/MPP02 port). Heavier and contradicts
   the decided stack ("computed with astronomy-engine").

Illumination: astronomy-engine's illumination helper is geocentric; up to ~1 % difference vs what
the observer sees near quarter phase. Topocentric phase angle is computed from the library's
vectors instead (Sun–Moon–observer angle). The exact library calls are confirmed from its shipped
type definitions during implementation.

Time conversion: Temporal (polyfill) with explicit `disambiguation`, rather than hand-rolled
`Intl` offset arithmetic (error-prone around DST transitions).

## Decisions

- Observer elevation in metres above sea level (from Open-Meteo DEM, user-editable). Horizons
  wants height above the WGS-84 ellipsoid; for fixtures we pass the same number to both sides, so
  the comparison is like-for-like.
- Rise/set definition: upper limb on a sea-level geometric horizon with standard refraction
  (Horizons `GEO` mode). Terrain/buildings horizon comes in M5.
- A local day's events are returned as a time-sorted list (a day can have zero, one, or — on a
  25-hour DST day or at high latitude — two of the same kind), plus `up-all-day` /
  `down-all-day` status.
- URL params: `lat`, `lon`, `elev`, `t` (ISO-8601 UTC instant), `refr` (`1`/`0`), `place`
  (display name). Invalid params fall back to defaults with a visible notice.
- Default view: Royal Observatory Greenwich (51.4779 N, 0.0015 W, 46 m), current time.
- Horizons fixture set: Paris, Sydney, Quito (2850 m), Mauna Kea (4205 m), Tromsø (69.6° N),
  Tokyo in 2030, Greenwich at J2000 — several times per site, covering Moon above and below the
  horizon.

## Left to the implementer

File-level structure inside each folder, component styling (frontend-design skill), copy text.
