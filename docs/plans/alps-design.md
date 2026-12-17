# Alps alignments — design

Approved 2026-12-17, with one change from the user: the Moon should be "around" the summit, not
stuck to it (tolerances below widened from 1° / 3° to 3° / 6°); then: make that closeness a
setting, and intuitive (Goal 5). Lines marked _(my call)_ are Claude's proposals the user accepted wholesale ("everything you
say is perfect") but never chose individually.

## Why

The user wants to find **where the Moon will line up with a visible summit** of the Alps, as seen
from the chosen place: the summits the Moon passes near today stand out on the map, the one it
sits on right now glows, and a lazy user zoomed in on themselves still gets pointed at "which
mountain is nice here". It is the core of M6 (photo planning: the Moon aligned with a landmark),
brought forward for one day and generalised to every Alpine summit, with a line-of-sight check.

## Goals

1. **Heat map** over the Alps: summits visible from the chosen place, for the timeline's day
   (in the place's time zone, as the timeline defines it). The closer the Moon passes over a
   summit that day, the hotter it is. Recomputed when the place, the day or refraction changes.
2. **Glow**: at the moment shown, every summit the Moon is around glows (the Moon's centre within
   3°, about six Moon widths: the summit and the Moon fit one telephoto frame — the user asked
   for "around", not stuck to it). The closest one is named (ties: the highest) _(my call)_.
3. **Edge arrow** (the user's idea): when the day's best alignment is off-screen, an arrow at the
   edge of the free map points towards it with the summit's name, height and the time of the
   alignment. Tapping it jumps to that moment and zooms out to show the observer and the summit.
   If several summits tie, the highest is named _(my call)_.
4. **Only visible summits**: hidden behind terrain → never shown. The sight line accounts for the
   Earth's curvature and the bending of light in the air. Summits that only just clear a ridge,
   within the terrain data's error, show dimmer and say "may be hidden" _(my call)_.
5. **Settings switch** "Alps alignments" in the gear's Settings, beside Viewing verdict and
   Moonlight (which group it sits in is the builder's call), on by default, remembered on this
   device; off hides heat, glow and arrow and stops all fetching. Under it, **"How close"**:
   Close (1°, "Moon touching the summit"), Around (3°, default, "Moon beside the summit"),
   Nearby (6°, "Moon in the same view"), each with a small picture of the Moon at that distance
   from a peak, so nobody has to think in degrees. Remembered on this device; greyed out while
   the switch is off; a change re-runs only the day's search.
6. **Map key** gets a line for the heat; **credits** for the summits (OpenStreetMap) and the
   terrain data appear in Settings › About and in the map's credit line while the layer shows.
7. **Out of range** (no Alpine summit can be above the horizon from the place, e.g. Paris):
   nothing shows, nothing is fetched.

## Non-goals

- Searching beyond the timeline's day (the 30-day search is M6, on this groundwork).
- Buildings and trees as obstacles (they come with the 3D view, M5).
- Cloud cover (M4), focal length and the Moon's apparent size (M6).
- Summits outside the Alps.

## Anti-goals

- **A summit shown as visible when terrain hides it.** A false "go here" is worse than a miss:
  uncertain cases are labelled borderline, never upgraded to visible.
- **A slower timeline.** Scrubbing only looks up which visible summits the Moon is on; the heavy
  work runs once per place (visibility) and once per day (the day's closest approaches), off the
  main thread.
- **Leaning on free public services.** Summits ship with the app (one extract, run by hand);
  terrain tiles are fetched only while the switch is on and the place is in range, then cached.
- **Any Moon position not from astronomy-engine** (topocentric, as everywhere else).

## Facts found (2026-12-17)

- **AWS Terrain Tiles** (Tilezen/Mapzen "joerd", AWS Open Data):
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`. Checked: HTTP 200,
  `Access-Control-Allow-Origin: *`, 256 px PNG, a z9 Alps tile is 160 KB. No key, no stated rate
  limit. Decode (joerd `formats.md`): `(red * 256 + green + blue / 256) - 32768` metres, e.g.
  rgb(137, 219, 68) → 2523.265625. Built 2017 (v1.1), not updated (terrain barely changes).
- **Sources over the Alps** (joerd `data-sources.md`): zoom 9 from EU-DEM (30 m); zooms 10–15 from
  SRTM (30 m), Austria from data.gv.at (10 m). SRTM has known gaps and errors in steep terrain —
  one reason for the borderline label.
- **Required credits** (joerd `attribution.md`; "appear in a place that is reasonable"):
  "Europe terrain data produced using Copernicus data and information funded by the European
  Union - EU-DEM layers"; "…SRTM terrain data courtesy of the U.S. Geological Survey"; "Austria
  terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich"; and
  "Mapzen".
- **Summits**: OpenStreetMap `natural=peak` with `name` and `ele` (ODbL: "© OpenStreetMap
  contributors"). The count is not measured yet (a quick Overpass count was refused, HTTP 406);
  the extraction script measures it. Expected thousands to low tens of thousands.
- **Distance matters**: Mont Blanc from Lyon (~170 km) sits ~2.3 km below a straight-line
  estimate without refraction, ~2.0 km with normal refraction.
- **Already in the app**: `moonTrack` (the day's sampled sky path), `moonPosition` (topocentric,
  refraction toggle), `geodesicDistanceKm` / `geodesicDestination`, the provider pattern (zod,
  `ProviderError`, TTL cache in memory + IndexedDB), the map's layer list (`mapStyle.ts`), the
  Settings switches stored on the device, the map padding around the overlays.

## Approaches considered

**Terrain for the sight lines**

- **AWS Terrain Tiles, decoded in a Web Worker (chosen).** Free, no key, covers any region (a
  sight line from Lyon crosses the plains first), PNG decoded with the browser's own
  `createImageBitmap` + `OffscreenCanvas`: no new package.
- Cesium World Terrain: needs Cesium (heavy, and by rule only inside the 3D view) and the ion
  token. Tied to M5.
- Open-Meteo elevation (the app's current lookup): at most 100 points a call; one place needs
  millions of samples. Out.
- A precomputed Alps height grid shipped with the app: tens of MB at a useful resolution, and
  places outside the Alps need terrain beyond it. Out.

**Summits**

- **One OSM extract, run by hand and committed with its query (chosen)**, like the Horizons
  fixtures; loaded lazily with the feature.
- A live Overpass query per place: a shared free service, slow, can fail. Out.
- Peaks from the map's own vector tiles: only tiles already loaded, thinned by zoom. Incomplete.

**Drawing**: MapLibre's built-in `heatmap` and `circle` layers; the arrow is an HTML overlay.

## Design

### Core (pure, test-first): `src/core/alps/`

- **Sight geometry.** Apparent elevation angle of a point at great-circle distance `d` and height
  `h` from an eye at height `h0` (ground + 1.7 m eye height _(my call)_), on a sphere of effective
  radius `R / (1 − k)`: `k = 0` with refraction off (airless, like the Moon), `k = 0.13` with it
  on (the standard terrestrial refraction coefficient — a typical value; real air varies, part of
  the borderline margin).
- **Line of sight.** Given terrain heights sampled along the great circle to a summit:
  `visible | borderline | hidden`, by the clearance between the summit's angle and the highest
  angle in front of it; borderline when the clearance is within the terrain error margin.
- **Range.** A summit can only be above the horizon within `√(2R′h0) + √(2R′h)`; the place is
  "in range" when any summit is.
- **Alignment.** Angular separation on the sky between the Moon (azimuth, altitude) and a summit
  (azimuth, apparent elevation). For a day's Moon track: each summit's closest approach (time,
  separation), refined between track samples. "Around the summit" is separation ≤ the chosen
  closeness (1° / 3° / 6°, default 3°: the user's "around, not stuck to it"); heat weight
  `1 − separation / (2 × closeness)`, 0 beyond.

### Data and providers

- **`TerrainProvider`** interface in `src/providers/terrain/` + the Terrarium implementation:
  a tile → heights (metres), `ProviderError` on failure, cached (static data: long TTL).
- **Summits file**: `pnpm data:alps-peaks` (network, run by hand) queries Overpass once inside an
  Alps outline and writes a compact file (name, latitude, longitude, height) committed with the
  query that produced it.

### Worker

One Web Worker (Vite's native `new Worker(new URL(…), { type: 'module' })`): for a place it picks
the summits in range, fetches the tiles the sight lines cross (finer near the observer, coarser
far away), and classifies each summit; for a day it computes the closest approaches from the
Moon track. Visibility is kept per place (+ refraction), approaches per day.

### Feature: `src/features/alps/`

- Map layers: the heat (visible summits weighted by the day's closest approach; borderline ones
  dimmer), the glow of summits the Moon is around now, and the closest one's name. Colour ramp validated for the dark map.
- The edge arrow: on the edge of the free part of the map (the existing padding keeps it clear of
  the pills, card and sheets), pointing along the screen bearing to the summit. A button named
  e.g. "Mont Blanc, 4,806 m, lines up at 21:14". Height follows the units setting. If the Moon
  is around an off-screen summit now, the arrow points to that one instead _(my call)_.
- Map key: a heat line; "Moon by Mont Blanc now" while a summit glows (so the alignment is not
  only a colour); "No summit lines up today" when none does; a quiet "Finding summits…" while the
  worker runs.
- Failure: a notice like the map tile one ("Mountain heights couldn't load: Alps alignments are
  unavailable for now"), never partial results.
- Settings switch and credits as in Goals 5–6.

### Budget

- Main bundle unchanged: summits and worker load only when the switch is on and the place is in
  range.
- A new place: visibility in ≤ 3 s on a laptop, ≤ 10 MB of tiles the first time, cached after
  _(my call; measured in the plan, the tile zooms are set to meet it)_.
- Scrubbing: no fetch, no worker round trip beyond the day change.

## Left to the builder

- Tile zoom by distance, sample spacing along a sight line, and the borderline margin: from
  measurements, within the budget.
- The Alps outline for the extract; the summits file's format.
- Heat colours and glow style (dataviz validator against the dark map).

## Testing

- Core, test-first: flat ground at short range; the curvature drop at 170 km against the closed
  formula, with `k = 0` and `k = 0.13`; synthetic profiles that are clear, blocked and borderline;
  sky separation; closest approach with refinement; the weight curve; the range formula.
- Provider: the documented Terrarium example decodes to 2523.265625 m; bad responses give a
  `ProviderError`.
- Real terrain: committed fixture tiles for a few sight lines — Mont Blanc visible from Geneva
  and from Lyon (Fourvière); at least one hidden case, chosen and verified in the plan.
- e2e (stubbed tiles, a small summits file): heat appears; the glow at the alignment time; the
  arrow when zoomed in, and its tap jumps the time; the switch off hides everything; a place out
  of range shows nothing; the failure notice; zero console errors. Screenshots in
  `docs/screenshots/alps/`.

## Housekeeping

- CLAUDE.md "Stack" gains AWS Terrain Tiles and the OSM summits extract once approved; the
  credits rule already covers showing them.
- Work on a new branch from `ui-refinement` (which is not merged yet).
