You are helping me build a web app iteratively. Plan and scaffold first; do not build everything at once.

## Goal

An interactive map where I choose a place, date and time and see:

- where the Moon is: azimuth, altitude, distance, phase, illumination, rise/transit/set;
- a 2D map view (observer + direction line toward the Moon, rise/set azimuths);
- a 3D street-level view with real terrain and buildings, showing the Moon in the sky relative to the surrounding buildings (is it visible or hidden?);
- the weather forecast for that place/time (cloud cover low/mid/high, precipitation, visibility) WITH its uncertainty.

## Accuracy requirements

- Moon position is computed locally with `astronomy-engine`, never guessed.
  - Topocentric coordinates (observer lat/lon/elevation; lunar parallax ≈ 1°).
  - Atmospheric refraction as a toggle.
  - UTC internally; display in the location's IANA time zone (DST-correct).
- Unit tests against JPL Horizons reference values: ≥5 locations/dates, fixtures committed, target error < 1 arcminute.
- Weather is never shown as certain:
  - Open-Meteo forecast + ensemble API → show spread/probabilities (e.g. P(cloud cover < 30%)), model name, forecast run time.
  - Beyond the forecast horizon (~16 days): show "no forecast available", never fake data.

## Stack (decided)

- TypeScript (strict), React, Vite, pnpm, Vitest, Playwright (e2e), ESLint + Prettier.
- 2D: MapLibre GL JS with keyless tiles (e.g. OpenFreeMap).
- 3D: CesiumJS with Cesium World Terrain + Cesium OSM Buildings (optional Google Photorealistic 3D Tiles). Lazy-load Cesium (heavy bundle). Camera at observer eye height, Moon rendered at the computed az/alt.
- State: Zustand. Place/date/time live in URL query params (shareable links).
- No backend for now. Keys (Cesium ion) in `.env`, documented in `.env.example`.
- Deploy: static hosting (Cloudflare Pages or Vercel).

## Architecture rules (backend can be added later)

- `src/core/`: pure TS, no React/DOM. Astronomy, time, geometry, photo-planning math. Fully unit-tested.
- `src/providers/`: interfaces (`WeatherProvider`, `GeocodingProvider`, `ElevationProvider`) + direct public-API implementations. A future backend proxy = a new implementation, zero UI changes.
- `src/features/`: UI by feature (map2d, view3d, timeline, weather, planner).
- Validate all external responses with zod; cache with TTL (memory + IndexedDB).
- No abstraction beyond the provider interfaces unless justified.

## Skills & tools installed: use them proactively

- Superpowers: follow its workflow. `brainstorming` at the start of each milestone, `writing-plans` before coding, `test-driven-development` (red → green → refactor) for all `src/core` code, `systematic-debugging` for every bug (root cause before any fix), `verification-before-completion` before declaring a milestone done.
- Context7: look up current docs before using any API of astronomy-engine, CesiumJS, MapLibre GL JS, Open-Meteo, Zustand, zod, Vite. Never rely on memory for library APIs.
- Playwright: after each UI milestone, open the app in a real browser, run the main flow, take screenshots, check console errors. Keep an e2e smoke test per feature.
- frontend-design: for layout, visual hierarchy and styling decisions.
- vercel-react-best-practices: when writing or reviewing React components (re-renders, memoization, bundle size).
- web-design-guidelines: accessibility/UX audit (mandatory in M7).
- Built-in commands: `/review` before each milestone commit, `/simplify` when a module grows, `/security-review` before any deployment (exposed API keys, CSP).
- If a skill/tool you need is missing, tell me which one and why. Do not install anything yourself.

## Milestones

M1: Scaffold, CLAUDE.md, core Moon calculations + Horizons tests, minimal UI (place search, date/time picker, numeric results).
M2: 2D map: click to set observer, Moon azimuth line, rise/set azimuths, phase display.
M3: Time slider (minutes → days), Moon path across the sky.
M4: Weather: forecast + ensemble, timeline chart of cloud cover vs Moon altitude.
M5: 3D street-level view with buildings and the Moon in the sky.
M6: Photo planning: pick a landmark → find dates/times when the Moon aligns with it (azimuth/altitude tolerance, landmark height and distance), filtered by cloud-cover probability; Moon apparent size vs focal length.
M7: Public deployment, PWA, performance, accessibility.

## How we work

1. First reply: ask any blocking questions, then propose the folder structure, the dependency list with a one-line justification each, and the CLAUDE.md content (decisions, conventions, and the skills workflow above). Wait for my approval before coding.
2. One milestone at a time. Each ends with: passing unit + e2e tests, lint, Playwright screenshots, `/review` done, how to run/demo it, and a git commit. Stop and wait for me after each.
3. Flag anything uncertain instead of guessing.
