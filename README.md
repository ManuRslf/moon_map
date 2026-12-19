# Moon Map

Pick a place, a date and a local time to see where the Moon is in the sky: azimuth, altitude,
distance, phase, illumination, and that day's moonrise, transit and moonset. Everything is
computed in the browser. There is no backend.

It also says whether tonight is a good time to look, clouds included, and draws the forecast
clouds on the map.

Status: **M4** done (Moon calculations checked against JPL Horizons, 2D map, time slider and sky
path, Alps alignments, weather with its uncertainty). Coming next: 3D street view (M5), photo
planning (M6), deploy/PWA/accessibility (M7).

![Nice under broken clouds](docs/screenshots/M4/1440-uncertain.png)

## Run it

Requirements: Node ≥ 22.18 and pnpm 12 (`corepack enable` or a global pnpm).

```sh
pnpm install
pnpm dev            # http://localhost:5173
```

Production build:

```sh
pnpm build && pnpm preview   # http://localhost:4173
```

No API keys are needed so far. `.env.example` lists the variables later milestones will use. Copy it to
`.env`, which is gitignored.

## Demo (M1)

1. Open the app. It starts at the Royal Observatory Greenwich at the current time.
2. **Find a place**: type "Paris" and press _Search_. Searches run only on submit, because the
   public Photon instance is meant for occasional queries. Pick a result. The elevation is then
   looked up automatically.
3. **Date and local time**: the time is wall-clock time _at the chosen place_, in its IANA time
   zone, whatever your computer's zone is. The UTC instant is shown under the inputs. Try
   2026-03-29 02:30 in Paris. That time does not exist (the DST gap), so the app moves it forward
   and says so.
4. **Refraction**: the checkbox switches between the airless geometric position and the
   apparent position with standard atmospheric refraction. Near the horizon this changes the
   altitude by about half a degree.
5. **Rise, transit and set**: events for the local calendar day. At high latitudes you may see
   "The Moon stays above the horizon all day" or "below the horizon all day". Example:
   [Tromsø, 12 Jan 2027](http://localhost:5173/?place=Troms%C3%B8%2C+Norway&lat=69.65163&lon=18.95586&elev=16&t=2027-01-12T12:00:00Z&refr=1).
6. **Share**: the URL always holds the full state: `lat`, `lon`, `elev` (m), `t` (ISO UTC),
   `refr` (0/1) and `place`. Invalid parameters fall back to defaults and a notice says which ones.

## Demo (M2: 2D map)

1. Open
   [Paris, 23 Dec 2026, 21:00](http://localhost:5173/?lat=48.8566&lon=2.3522&elev=35&t=2026-12-23T20:00:00Z&place=Paris).
   The map fills the top of the page:
   - The observer is the ring in the middle.
   - The **solid** line is the direction of the Moon now. It turns **dashed** when the Moon is
     below the horizon (try 12:00 the same day).
   - The phase disk sits on that line.
   - The thin, labelled lines show where the Moon rises (blue) and sets (pink) that local day.
2. **Move the observer**: click the map, or drag the ring. The heading switches to coordinates,
   the elevation is looked up again and the URL updates. The map stays where you put it. A place
   from search, the coordinates form or a link recentres it, even when it is the same place
   again. Double-click does not zoom, because a click sets the observer. Zoom with the wheel,
   pinch or `+`/`−`.
3. **Lines** are geodesics on the WGS-84 ellipsoid (GeographicLib) that start along the
   topocentric azimuth. They always reach past the edge of the view (at most 5000 km). They stay
   continuous across the 180° meridian (try Suva, Fiji, zoomed out) and stop at the Mercator
   edge near the poles.
4. **Legend** (top left of the map): it repeats every direction as text, e.g. "Moonrise 15:56,
   45.5° NE", so the map's content is also available without the map.
5. **Failures**: without WebGL 2, or if the map style can't load, a short message replaces the
   map and everything else keeps working. A tile that fails shows a small notice.

The map (MapLibre GL, about 310 kB gzipped plus its worker) loads on demand. The initial bundle
is 177 kB gzipped (M1: 175 kB).

## Demo (glass interface)

The whole app sits on a NASA render of the Moon, cropped so its lit edge rises behind the cards.
Screenshots at 1440×900, 1024×768 and 390×844, settings open and collapsed:
[docs/screenshots/redesign/](docs/screenshots/redesign/). Design and decisions:
[docs/plans/redesign-proposal.md](docs/plans/redesign-proposal.md); audit:
[docs/plans/redesign-audit.md](docs/plans/redesign-audit.md).

1. **Desktop (≥ 1024 px)**: the map takes the top 60 % of the screen. Settings float over its left
   side in a glass panel: place search, coordinates, date and local time, view, layers,
   refraction, units. The panel button on its top right collapses it to an icon rail; the rail's
   buttons reopen it at search or at the date. The map keeps the observer centred in the part the
   panel leaves free. The cards below show position (with a sky dial: zenith in the middle,
   horizon as the rim), phase, rise/transit/set, distance and apparent size, weather and timeline.
2. **Tablet (768–1023 px)**: the same panel starts collapsed; cards in two columns.
3. **Phone (< 768 px)**: a bar at the bottom keeps the place and time in view; **Settings** opens
   them in a bottom sheet (Esc, ✕ or a tap outside closes it). Cards in one column.
4. **Map controls** (top right): zoom, **use my location** (asks for permission only when
   pressed; the position is only used to set the place) and a north mark (the map is always north-up).
5. **Units**: "km, m" or "mi, ft". Remembered on this device, not put in the link.
6. **Not built yet**, shown honestly: the 3D view and the buildings layer (disabled, with the
   reason).
7. **Readability**: text contrast was measured on real screenshots against the brightest
   backdrop pixel behind each text: all ≥ 4.5:1 (lowest 5.6:1). Without `backdrop-filter`, or with
   `prefers-reduced-transparency`, panels are solid. Reduced motion: no slide or fade.

Panning speed with the glass panel open could not be measured meaningfully in headless Chromium
(software WebGL: about 15–20 fps with or without the panel). Check it on a real laptop: DevTools
→ Rendering → Frame rendering stats, then drag the map with the panel open.

Initial bundle: 181 kB JS gzipped, 5 kB CSS. Inter (variable, latin): 73 kB; only the subsets a
page needs are downloaded. Background: 25 kB (AVIF, 1920 px) to 48 kB (WebP, 2560 px).

## Demo (M3: time slider and sky path)

Screenshots: [docs/screenshots/M3/](docs/screenshots/M3/). Design (not yet approved, built while
the user was away) and plan: [docs/plans/M3-design.md](docs/plans/M3-design.md),
[docs/plans/M3-plan.md](docs/plans/M3-plan.md).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1` and scroll to
   **Timeline** (full width on wide screens).
2. **The chart**: the Moon's altitude over the local day. It is solid above the horizon and
   dashed below, as on the map. The dot and the blue line are the current moment, at the exact
   altitude shown in the position card. Hover to read any time; click to go there.
3. **The slider** moves the app's moment. Every card, the sky dial and the map follow, and the
   link updates when you stop. With the keyboard: arrows step one minute, Page Up/Down make
   bigger jumps, Home/End go to the window's first and last minute.
4. **6 hours / Day / Week**:
   - 6 hours: local blocks 00–06, 06–12, 12–18 and 18–24;
   - Day: midnight to midnight;
   - Week: Monday to Sunday.

   **Previous / Next** keep the local time of day (21:30 stays 21:30 across a clock change).
   **Now** returns to the present.

5. **Clock changes**: open `t=2026-03-29T12:00:00Z`. The day is 23 hours long: the slider ends at
   23:59, and the axis skips 02:00.
6. **Sky path**: the position card's dial now draws the Moon's path across the sky for the day.
   It is clipped at the horizon; the compass letters sit just outside the rim.
7. **Show as a table**: the same altitudes and azimuths, every hour (every 6 hours for a week).
8. Cloud cover joined the chart in M4 (see below).

Cost of one slider step: about 1.4 ms of React work (median, production build). The map's
repaint is on top of that; headless Chromium renders it in software, so judge the feel on a real
laptop.

## Demo (UI refinement)

Screenshots at 1440×900, 1024×768 and 390×844:
[docs/screenshots/refinement/](docs/screenshots/refinement/). Design (built while the user was
away; not yet reviewed) and plan: [docs/plans/refinement-design.md](docs/plans/refinement-design.md),
[docs/plans/refinement-plan.md](docs/plans/refinement-plan.md).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1`.
2. **Viewing verdict** (top panel): "Great night to see the Moon: 43° up in the east, 100% lit."
   It uses the Moon's altitude and phase and whether the Sun is up (and, since M4, the clouds). Set the
   time to 12:00: "Poor time to see the Moon: it is below the horizon." The **Try …** button jumps
   to the next good time in the next 30 days.
3. **Panels**: Viewing verdict, Moon, Location and Time. Each header opens and closes its panel
   and shows a one-line summary while closed. The **Panels** switches in the settings do the same.
   Verdict and Moon start open; the choice is remembered on this device.
4. **Settings**: place search (the icon button searches), **Manual location** (coordinates and
   elevation, closed by default), date and time, the timeline, panel switches, **Display** (view,
   layers, refraction, units) and **About** (every data source and its licence).
5. **Timeline** in the settings: on screens 768 px and wider, the ↔ button moves it below the map
   at full width, and back again. The span, the table and the time stay as they were. Moonrise
   and moonset are dots on the horizon line, in the same colours as on the map and in the Moon
   panel.
6. **Tooltips**: hover a dotted-underlined term (Altitude, Azimuth, lit, Moonrise…) for about
   0.6 s, or focus it with Tab, or tap it. Icon buttons have tooltips too. Esc closes them.
7. **Moonlight**: the glass panels get a faint light edge on the side the Moon is on (east at
   21:00 here). Its strength follows the Moon's altitude and phase; there is none when the Moon is
   down or less than 20 % lit.
8. **Readability**: text contrast measured on real screenshots against the brightest backdrop
   pixel behind each text, with every drawer, panel and the expanded timeline open: all ≥ 4.5:1
   (lowest 5.9:1).

Initial bundle: 190 kB JS gzipped (181 kB at the glass redesign), 6.8 kB CSS.

## Demo (UI refinement, round 2)

Screenshots (desktop, iPad landscape and portrait, phone):
[docs/screenshots/refinement-2/](docs/screenshots/refinement-2/). Design:
[docs/plans/refinement-2-design.md](docs/plans/refinement-2-design.md).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1`.
2. **Below the map**, only two things: the verdict line ("Great night to see the Moon: 43° up in
   the east, 100% lit.", the clouds caveat behind its ⓘ) and the **Moon over Paris** panel. Its
   **More details** holds RA/Dec, phase angle, the coordinates and elevation, local time, time
   zone, UTC and whether it is day or night.
3. **Moonlight on the map**: a soft glow from the edge the Moon is on (east here), as strong as
   the glass edges. Set the time to 12:00 (Moon down): no glow.
4. **Place and time** (the left panel; on phones, the pencil in the bottom bar): search, manual
   location, date and time (the clock icon beside the heading is "Now"), and the timeline.
5. **Settings** (the gear, top right of the map): show or hide the verdict, open the Moon panel,
   the wide timeline (tablets and up), the moonlight effect, view, layers, refraction, units, and
   About. Esc or a click outside closes it. The verdict and moonlight choices are remembered on
   this device.
6. **Buttons** are icons ([Phosphor](https://phosphoricons.com), duotone) without a box; hover
   or focus one for its name. The touch area stays 44 px.
7. **Readability**: contrast measured on real screenshots with every drawer, the Settings menu
   (top and end) and the expanded timeline open: all text ≥ 4.5:1 (lowest 5.95:1).

On an iPad on the same Wi-Fi: `pnpm build && pnpm preview --host 0.0.0.0 --port 4175`, then open
`http://<this computer's LAN IP>:4175`. "Use my location" needs HTTPS, so on the iPad search for
the place instead. If the page doesn't load, the firewall may be blocking the port.

Initial bundle: 202 kB JS gzipped, 7.0 kB CSS. About 10 kB of the 12 kB increase is icon data:
each Phosphor icon file carries all six weights, and only duotone is used (to trim in M7).

## Demo (UI refinement, round 3: map first)

Screenshots (desktop, iPad landscape and portrait, phone; each panel open):
[docs/screenshots/refinement-3/](docs/screenshots/refinement-3/). Design and plan:
[docs/plans/refinement-3-design.md](docs/plans/refinement-3-design.md),
[docs/plans/refinement-3-plan.md](docs/plans/refinement-3-plan.md).

1. Open
   `/?lat=46.2044&lon=6.1432&elev=375&place=Geneva&t=2026-12-24T20:00:00Z&refr=1`.
2. **The map fills the screen.** On top: two pills, **📍 Geneva** and **🕘 Thu 24 Dec, 21:00**,
   and the verdict as a headline ("Great night to see the Moon: 34° up in the east, 99% lit.").
   Top right: the gear and the map controls.
3. **The Moon card** (top left; at the bottom on phones): phase, altitude and direction, % lit,
   and the map key with the day's moonset and moonrise. **Show more** grows it into the full
   details (position and sky dial, phase, distance and size, rise/transit/set, More details).
   Every visit starts with the short card.
4. **The place pill** opens search and Manual location; **the time pill** opens date, time, Now
   and the timeline. One panel at a time; Esc, ✕, the pill again or a tap on the map closes it
   (the tap never moves the observer). Typed text stays when a panel closes.
5. **Phones**: the place panel drops from the top, the time panel rises from the bottom (at most
   half the screen), so the map stays in view while you scrub; the verdict heads the card. The
   time pill drops the weekday when the bar is narrow.
6. **The observer stays in the free part of the map**: the camera pads by whatever covers it
   (pills, card, an open panel). The verdict headline doesn't count, so the map doesn't jump when
   the verdict gains a "Try …" line while you scrub.
7. **Settings** (the gear): verdict on/off, moonlight, view, layers, refraction, units, About.
   Opening it closes a pill's panel.
8. **Readability**: contrast measured on the screenshots (every text box against the rendered
   pixels around it, 14 states): all ≥ 4.5:1, lowest 8.3:1.

On an iPad on the same Wi-Fi: `pnpm dev` now listens on the network (`vite.config.ts`,
`host: true`). Open `http://<this computer's LAN IP>:5173`. This exposes the dev server to
everyone on that network, so use it on a network you trust.

Initial bundle: 198 kB JS gzipped (was 202 kB), 6.3 kB CSS (was 7.0 kB): the Moon photo
background and the old panels are gone.

## Demo (Alps alignments)

Screenshots (desktop and phone: Geneva by Mont Blanc, the arrow from Lyon, the framed view,
Settings): [docs/screenshots/alps/](docs/screenshots/alps/). Design and plan:
[docs/plans/alps-design.md](docs/plans/alps-design.md),
[docs/plans/alps-plan.md](docs/plans/alps-plan.md).

1. Open `/?lat=46.2096&lon=6.1503&elev=375&place=Geneva&t=2026-03-15T04:50:00Z`.
2. **The key reads "Moon by Mont Blanc / Monte Bianco now"**: the Moon passes 0.08° from its
   summit at that minute, and the summit is in plain sight from Geneva.
3. **The heat map** (gold, over the Alps) shows every summit the Moon passes around today,
   seen from your place, brighter the closer it passes. Each spot carries its summit's name;
   where names would overlap, the closer pass keeps its name, and zooming in shows more. The
   summit the Moon is by right now glows and carries a highlighted name. Summits that terrain hides are left out; ones that the terrain
   data can't settle within its error are dimmer and say "may be hidden". A pass doesn't count
   when the Moon is lower than the summit by more than half its width: it is behind the mountain.
   A rising or setting Moon that passes just below a summit still counts from the moment it is
   level beside it.
4. **Zoomed in, the arrow** at the map's edge points to that summit (or to the day's best one)
   and names it: "Crête de la Charmille, 1627 m, lines up at 05:32". A tap moves time to that
   minute and frames you and the summit.
5. **Settings › Map**: "Alps alignments" on or off (remembered), and **How close**: Close 1°
   (Moon touching the summit), Around 3° (the default), Nearby 6° (Moon in the same view). The
   heat fades out at twice the chosen distance.
6. **Out of range** (Paris, Greenwich): nothing is computed and no terrain is fetched.

How it works: 46,411 named Alpine summits from OpenStreetMap ship with the app (loaded only
when the feature runs). A worker finds the summits the Moon passes within twice the chosen
distance today, seen from the ground under you (the terrain data's, if your place's elevation is
lower). It then walks each sight line over AWS Terrain Tiles (finer tiles near you, coarser far
away, with Earth curvature and refraction). The walk stops at the first ridge that surely hides
the summit. Tiles are cached on the device for a year.

First visit, production build, real tiles (three runs): Zermatt 2.5–3.0 s, Saas-Fee 2.5–4.0 s,
Geneva 3.3–6.1 s, Lyon 5.1–6.0 s, 7–22 tiles (1.0–2.8 MB). Revisits: 0.3–1.5 s, nothing
fetched. Places far from the Alps wait longest: the tiles come from one US server, and each
batch of tiles takes 0.4–1.7 s.

## Demo (M4: weather and clouds)

Screenshots (1440, 1280 and 390 px): [docs/screenshots/M4/](docs/screenshots/M4/). Design and
plan: [docs/plans/M4-design.md](docs/plans/M4-design.md),
[docs/plans/M4-plan.md](docs/plans/M4-plan.md). Forecasts reach about 15 days ahead, so pick a
date in the next two weeks.

1. Open the app, choose a place and a time when the Moon is up. **The verdict** now counts the
   clouds and carries an arrow:
   - **green, up**: the Moon is well placed and at least 60% of the forecast runs have a clear sky
     (less than 30% cloud);
   - **amber, sideways**: not sure. Between 30% and 60% of the runs are clear, the Moon is up in
     daylight, or the clouds aren't known;
   - **red, down**: the Moon is badly placed, or fewer than 30% of the runs are clear.

   The **Try …** button looks for the next good time under the same rules. Beyond the forecast it
   says "clouds not known yet".

2. **Clouds on the map**: as much cloud as forecast, for the hour shown, drawn under the place
   names. Their amount is the forecast; their shapes and shading are invented (the forecast has one value about
   every 25 km). Move the slider: the clouds follow hour by hour. Zoom out to see the weather
   around you. Settings › Map › **Clouds** turns them off (remembered on this device).
3. **The key** reads "Clouds 25% (0–70%)": the middle forecast run, then the range that eight runs
   in ten fall in. **Show more** adds the chance of a clear sky, low/mid/high cloud, rain, visibility,
   the model and when its runs started.
4. **The timeline** shows the same range as a grey band behind the Moon's curve, and the table has
   a Clouds column.
5. **Move the Moon**: press the moon button on the right of the map, then drag the Moon round the
   place. Time follows it, day after day if you keep turning. In the tropics there are directions the
   Moon never takes: there it stays where it is. With the keyboard: arrows step 10
   minutes, Page Up/Down an hour.
6. **No forecast**: pick a date next month, or one in the past. The map has no clouds and the card
   says so; nothing is extrapolated.

Quota: the free Open-Meteo service allows 600 calls a minute. A view of the map costs at most 80,
once for all its hours, and answers are kept for 3 hours. If the quota runs out, the app waits for
it to reset and keeps the clouds it has.

Drawing the clouds runs in a worker: about 0.2 s for a new view, under 20 ms for another hour.
Initial bundle: 208 kB JS gzipped, 6.8 kB CSS.

## Scripts

| Command                    | What it does                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm dev`                 | Vite dev server                                                                                      |
| `pnpm build`               | Type-check (`tsc -b`) and production build                                                           |
| `pnpm preview`             | Serve the production build                                                                           |
| `pnpm typecheck`           | TypeScript project references (core / app / node)                                                    |
| `pnpm test`                | Unit tests (Vitest)                                                                                  |
| `pnpm test:cov`            | Unit tests with coverage. `src/core` must stay ≥ 95 % (branches: 97 %)                               |
| `pnpm e2e`                 | Playwright smoke tests: builds, serves on :4173, runs Chromium                                       |
| `pnpm lint`                | ESLint (strict type-checked + architecture rules) and Prettier check                                 |
| `pnpm format`              | Prettier write                                                                                       |
| `pnpm fixtures:horizons`   | Regenerate the JPL Horizons reference fixtures (network, run by hand)                                |
| `pnpm data:alps-peaks`     | Re-extract the Alpine summits and their 1° cells from OpenStreetMap (Overpass; network, run by hand) |
| `pnpm fixtures:sightlines` | Regenerate the real-terrain sight-line fixtures (AWS Terrain Tiles; network, run by hand)            |

The first `pnpm e2e` needs a Playwright browser: `pnpm exec playwright install chromium`.

## Accuracy

- The Moon's position comes from [Astronomy Engine](https://github.com/cosinekitty/astronomy).
  It is topocentric: computed for your latitude, longitude and elevation, with aberration, on
  the true equator and equinox of date.
- Unit tests compare the app with [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) at 7 sites
  and 33 instants (Paris, Sydney, Quito 2850 m, Mauna Kea 4205 m, Tromsø 69.6° N, Tokyo 2030,
  Greenwich J2000). Each instant is checked airless and refracted. Azimuth, altitude, RA, Dec
  and the phase angle all agree within **1 arcminute** (great-circle). The fixtures and the
  exact queries that produced them are committed in
  [src/core/astro/fixtures/](src/core/astro/fixtures/).
- Rise and set times agree with Horizons within 1 minute (Horizons' own resolution) plus the
  time the Moon takes to move 1′. Rise and set use the Moon's upper limb with standard
  refraction. At high elevations Astronomy Engine thins the horizon refraction with the air
  density, while Horizons assumes sea-level air. The tests account for that difference
  explicitly (≈ 1 min at Mauna Kea).
- Refraction toggle: on, every angle shown (azimuth/altitude _and_ RA/Dec) is the refracted
  one, as in Horizons' refracted output. Rise and set times always use standard refraction,
  because that is how moonrise is defined.
- The distance shown is the instantaneous (geometric) distance from you to the Moon. It agrees
  with Horizons' geometric range within 1 × 10⁻⁴ (worst case in the fixtures: 14 km). Horizons'
  usual observer-table range ("delta") is a different quantity: it is light-time corrected,
  and because the Earth moves about 40 km along its orbit during the Moon's 1.3 s light time,
  it can differ from the geometric distance by up to ±40 km. The UI rounds distance to 100 km.
- Times are UTC instants internally. Local times use the location's IANA zone, looked up
  offline with `@photostructure/tz-lookup`. That lookup can be wrong very close to borders, so
  the zone name is always shown.

## Architecture

```
src/core/       pure TypeScript: astronomy, time zones, geometry (no DOM, no fetch, no clock)
src/providers/  geocoding (Photon), elevation and weather (Open-Meteo): zod-validated, typed
                errors, TTL cache in memory + IndexedDB
src/features/   UI per feature: place, timeline, moon, verdict, weather, map2d (MapLibre,
                lazy-loaded; draws the clouds in a worker), alps, settings; shared/ holds what
                several features use (panels, formatters, icons, hooks)
src/app/        shell and layout (full-screen map; pills, their panels, the Moon card, the
                camera padding they report), Zustand store, URL ⇄ store sync, composition
                root (services.ts)
e2e/            Playwright smoke specs (external APIs routed to fixtures)
```

The import direction is app → features → providers → core. ESLint enforces it. Project rules
and conventions are in [CLAUDE.md](CLAUDE.md). The milestone design and plan are in
[docs/plans/](docs/plans/).

## Data sources and attribution

- Moon and Sun positions: [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT),
  validated against [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).
- Place search: [Photon](https://photon.komoot.io) by komoot. Data © [OpenStreetMap
  contributors](https://www.openstreetmap.org/copyright) (ODbL).
- Map: [OpenFreeMap](https://openfreemap.org) vector tiles, © [OpenMapTiles](https://www.openmaptiles.org),
  data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), rendered with
  [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause). Geodesics:
  [GeographicLib](https://geographiclib.sourceforge.io) by C. F. F. Karney (MIT).
- Elevation: Copernicus DEM GLO-90 via the [Open-Meteo](https://open-meteo.com) Elevation API
  (CC BY 4.0). The free Open-Meteo API is for non-commercial use.
- Weather: ECMWF's IFS model (its 51-run ensemble, the ensemble mean and the single forecast) via
  [Open-Meteo](https://open-meteo.com) (CC BY 4.0), credited on the map, in the Weather details and
  in Settings › About.
- Alps alignments: summits © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
  (ODbL), extracted once through the Overpass API. Terrain heights:
  [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Terrarium), credited as
  their [attribution page](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
  asks, on the map and in Settings › About.
- Background: a frame of "Moon Phase and Libration, 2026" by
  [NASA's Scientific Visualization Studio](https://svs.gsfc.nasa.gov/5587) (public domain). Font:
  [Inter](https://rsms.me/inter/) (SIL OFL 1.1). Details in [ASSETS.md](ASSETS.md).
