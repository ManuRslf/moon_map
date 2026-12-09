# M2 design: 2D map

Status: scope approved by the user on 2026-12-09 ("ok" to all four recommendations). This file
records that agreement. Implementation plan: [M2-plan.md](M2-plan.md).

## Intent

Put the M1 numbers on a map. You see where you stand, which way to look for the Moon now, and
where it rises and sets that day. You can also move the observer by clicking the map. Brief:
"M2: 2D map: click to set observer, Moon azimuth line, rise/set azimuths, phase display."

## Goals

- **Map panel.** MapLibre GL JS with OpenFreeMap vector tiles (keyless). The style is `dark`, to
  match the twilight palette. The map is lazy-loaded, so the numeric results never wait for it.
- **Observer marker.** Clicking the map sets the observer, and the marker can be dragged. Either
  way the elevation is looked up as for a search, and the place name is cleared, so the heading
  shows the coordinates.
- **Recentring.** When the observer changes from search, the coordinates form or a link, the map
  recentres on it. It never snaps back while the user pans.
- **Moon direction line** from the observer:
  - It follows the geodesic (great circle) whose initial azimuth is the Moon's azimuth.
  - Solid when the Moon is above the horizon, dashed when below.
  - It is long enough to reach past the edge of the view at any zoom.
  - It stays continuous across the 180° meridian.
- **Moonrise and moonset lines** for the local day (from the M1 events). They are thinner and
  labelled with local times, e.g. "Moonrise 10:08". On a day with two rises, each one gets a line.
- **Phase on the map.** The M1 phase disk sits at the tip of the Moon line. A small legend
  explains the line styles.
- **Attribution.** OpenFreeMap, © OpenMapTiles and OpenStreetMap, through MapLibre's attribution
  control (the text comes from OpenFreeMap's TileJSON).

## Non-goals

Time slider and sky path (M3); weather (M4); terrain or buildings hiding the Moon (M5);
landmarks and alignment (M6); naming a clicked spot (reverse geocoding); saving the map zoom or
centre in the URL. The URL parameters stay `lat`, `lon`, `elev`, `t`, `refr` and `place`.

## Anti-goals

- A direction drawn from anything other than the computed topocentric azimuth.
- Hiding the map's information from people who can't use the map: everything it shows is also in
  the text results, and the coordinates form remains the keyboard way to set the observer.
- Making the numeric results wait for the map bundle.

## Constraints and facts (checked 2026-12-09)

- **`maplibre-gl` 6.21.0** (BSD-3-Clause, published 2026-12-04).
  - Bundle: about 1.1 MB minified main bundle, 302 kB gzipped. The worker is 524 kB (150 kB
    gzipped). The whole app is 175 kB gzipped today, so lazy loading is required.
  - v6 ships as ES modules only, with a separate worker. With Vite, the official recipe is
    `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'` followed by a
    one-time `setWorkerUrl(workerUrl)`. The CSS is `maplibre-gl/dist/maplibre-gl.css`, and
    markers don't work without it.
  - v6 requires WebGL2; without it the constructor throws. Named imports only.
  - `GeoJSONSource.setData` no longer accepts `waitForCompletion`.
  - Sources: the docs Introduction page and the v5→v6 migration guide (Context7 unavailable).
- **OpenFreeMap.**
  - No key. Styles available: liberty, bright, positron, dark, fiord.
  - Tiles go up to zoom 14 and are overzoomed beyond that.
  - CORS `*`.
  - The attribution comes from the TileJSON.
- **`geographiclib-geodesic` 2.2.0** (MIT, by C. F. F. Karney, the reference algorithm used by
  PROJ; published 2025).
  - `Geodesic.WGS84.DirectLine(...).Position(s, STANDARD | LONG_UNROLL)` gives points along the
    geodesic with continuous (unrolled) longitudes.
  - It ships as a UMD bundle with ES-style type definitions. Importing it from Vitest (Node) and
    from Vite must be verified first.
- **Why ellipsoidal geodesics.** A spherical formula applied to geodetic latitudes can be off by
  up to about 0.2° in azimuth at mid-latitudes, even over short distances. That is invisible on
  the map, but it is about 40 % of the Moon's diameter, and M6 needs exact bearings to landmarks.

## Approaches considered

1. **MapLibre used directly from one React component** (refs and effects; GeoJSON sources updated
   from the store). No wrapper dependency, and we control a single map instance. **Chosen.**
2. **`react-map-gl` (vis.gl) with MapLibre.** Declarative, but one more dependency and an
   abstraction layer over an API we use lightly.
3. **Leaflet with raster tiles.** Contradicts the decided stack (MapLibre with vector tiles).

Labels and the phase disk are **HTML markers**, not symbol layers:

- They are real DOM text, so they are accessible and testable.
- They need no glyph fonts, so the e2e stub style can be a bare background.
- They reuse the React `PhaseDisk` component.

## Decisions

- **Layout.**
  - Desktop: controls in the left column; on the right, the map at about 60 % of the viewport
    height with the results below.
  - Mobile: map (about 45 % of the viewport height), then results, then controls.
- **Geodesic code.** It lives in `src/core/geo` (pure TS, test-first): a path of points along a
  geodesic from a start point, an initial azimuth and a length, plus the distance between two
  points.
  - The line length covers the farthest corner of the visible map, with margin.
  - It is capped at 5 000 km so very long great circles don't wrap around the globe.
  - It is recomputed when the map stops moving.
- **Computed once.** The Moon position, illumination and the day's events are computed once and
  shared by the results panel and the map (shared memo in `features/shared`), not computed by
  each.
- **Code moves.** Features don't import each other, so `PhaseDisk` and `lookUpElevation` move to
  `features/shared`. The map gets the elevation provider as a prop from the composition root.
- **Click versus pan.** A click (not a drag-pan) sets the observer. Dragging the marker sets it
  on drop.
- **Recentring.** A change that did not come from the map recentres it: `flyTo`, or `jumpTo` when
  reduced motion is requested.
- **Failures.**
  - If WebGL2 is missing, or the style fails to load, the map area shows a short message instead.
    The rest of the app keeps working.
  - Tile and style errors are handled by a listener, so MapLibre doesn't log them as console
    errors. They show as a small notice on the map.
- **e2e.** The OpenFreeMap style URL is routed to a minimal local style (background only). Tests
  don't depend on the network and never request tiles. The screenshots use the real tiles.

## Risks to check first (plan task 1)

- The MapLibre 6 worker under a Vite 8 build plus preview (the official recipe, but not yet tried
  here).
- The GeographicLib UMD import in Vitest and in the Vite build.
- WebGL2 in Playwright's headless Chromium (needed for the map e2e tests).

## Left to the implementer

Colours and widths of the lines, legend wording, marker visuals (frontend-design principles),
default zoom (about 12), and the file structure inside `features/map2d`.
