# Moon Map

Pick a place, date and time → Moon position (az/alt, distance, phase, illumination,
rise/transit/set), 2D map, 3D street-level view with terrain + buildings, and a weather
forecast with its uncertainty. Static frontend; no backend yet.

**Resuming work? Read `.ai/progress.md` first** — it is the running progress log and hand-off
memory between sessions. Update it after every task (status table, decisions, next step).
Original brief: `docs/brief.md`; current task brief: `instructions.md`. Milestone design + plan:
`docs/plans/`.

## Commands

```
pnpm dev | build | preview | typecheck | test | test:cov | e2e | lint | format
pnpm fixtures:horizons   # regenerate JPL Horizons fixtures (network, run by hand)
```

## Stack (decided — ask before changing)

TypeScript strict · React 19 · Vite 8 · pnpm · Vitest · Playwright · ESLint + Prettier ·
MapLibre GL + OpenFreeMap · AWS Terrain Tiles + OSM summits extract (Alps) · CesiumJS + World
Terrain + OSM Buildings (lazy) · Zustand · zod · astronomy-engine · Temporal (temporal-polyfill) ·
@photostructure/tz-lookup · idb-keyval.
TypeScript pinned ~6.0 until typescript-eslint supports 7.x.
Don't take packages published in the last 24 h (pnpm release-age policy) — pin the previous release.

## Architecture

- `src/core/`: pure TS — no React, DOM, fetch, or `Date.now()` (time is always a parameter).
  Compiled by `tsconfig.core.json` without DOM lib; ESLint enforces the import rules.
  Astronomy, time, geometry, photo math. Written test-first; coverage threshold enforced.
- `src/providers/`: `WeatherProvider`, `GeocodingProvider`, `ElevationProvider` interfaces +
  public-API implementations. Every response parsed with zod; failures are typed
  `ProviderError`s, never partial data. TTL cache (memory + IndexedDB). A backend proxy later =
  new implementation, zero UI change.
- `src/features/<name>/`: UI per feature. Features communicate via the store, not each other.
  Providers reach features as props from the composition root (`src/app/services.ts`).
- `src/app/`: shell, Zustand store, URL ⇄ store sync, composition root.
- Import direction: app → features → providers → core. core imports nothing else.
- No abstraction beyond the provider interfaces unless justified in the plan.
- Cesium only via dynamic `import()` inside `features/view3d`.

## Correctness rules

- Moon position only from astronomy-engine, topocentric (lat, lon, elevation). Never approximate.
- Refraction is a toggle: off = airless; on = astronomy-engine `"normal"`.
- UTC instants internally. Local time only at input/display, in the location's IANA zone via
  Temporal; DST gaps/overlaps handled explicitly. Never use the browser's own time zone.
- URL = shareable state: `lat`, `lon`, `elev`, `t` (ISO UTC), `refr`, `place`. zod-parsed;
  bad params → defaults + visible notice.
- Units at core boundary: degrees, km (metres for elevation); azimuth from true north, clockwise.
- Weather never shown as certain: ensemble spread/probabilities, model name, run time.
  Beyond the forecast horizon: "No forecast available" — never extrapolate.
- Horizons fixtures committed with the query that produced them. Angular error < 1′
  (great-circle). Never loosen a tolerance to pass; report to the user instead.
- Photon public instance: search on submit only (it is for "very occasional searches").
- Show the attribution for every data source where its data appears (OSM/Photon, Open-Meteo).

## Conventions

- No `any`; no unexplained `!`. Named exports. camelCase.ts modules, PascalCase.tsx components.
- Tests colocated (`foo.ts` + `foo.test.ts`); `e2e/` has one smoke spec per feature.
- Secrets only in `.env` (gitignored), all documented in `.env.example`. `VITE_*` vars are
  public: restrict the Cesium ion token by domain.

## Workflow (every milestone)

1. brainstorming → agree scope. 2. writing-plans → `docs/plans/Mx-*.md`, approved before code.
2. Context7 before using any API of astronomy-engine, CesiumJS, MapLibre, Open-Meteo, Zustand,
   zod, Vite — never from memory. (If Context7 is unavailable: the package's shipped `.d.ts` +
   official docs.)
3. test-driven-development for all `src/core` (red → green → refactor).
4. systematic-debugging for every bug: root cause before any fix.
5. frontend-design for layout/style; vercel-react-best-practices for components;
   web-design-guidelines audit (mandatory in M7).
6. Playwright: run the main flow in a real browser, screenshots to `docs/screenshots/Mx/`,
   zero console errors.
7. `/simplify` when a module grows; `/code-review` before each milestone commit;
   `/security-review` before any deployment.
8. verification-before-completion. Done = unit + e2e green, lint clean, screenshots, review,
   run/demo notes in README, one commit. Then stop and wait for the user.

- A needed skill/tool is missing → tell the user which and why; never install anything unasked.
- Uncertain → flag it, don't guess.

## Milestones

M1 scaffold + core Moon + Horizons tests + minimal UI · M2 2D map · M3 time slider + sky path ·
M4 weather + ensemble · M5 3D view · M6 photo planning · M7 deploy, PWA, perf, a11y
