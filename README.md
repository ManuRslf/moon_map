# Moon Map

**Where will the Moon be, and will you be able to see it?** Pick a place and a time: Moon Map shows
the Moon's direction on the map, how high it stands, when it rises and sets, and whether the clouds
are likely to let you see it.

![Moon Map: the Moon's direction from Nice, with forecast clouds on the map and a green arrow saying it is a great night to see the Moon](docs/images/hero.png)

## What it does

- **A clear answer.** A green, amber or red arrow says whether it's a good time to look, and why.
  When it isn't, one tap takes you to the next good time.
- **The Moon on the map.** Lines show where it is now, where it rises and where it sets. Drag the
  Moon around your place to move through time.
- **Honest clouds.** The map shows as much cloud as the forecast gives, hour by hour. You always see
  the chance and the range, never a single certain number. Past the end of the forecast, it says so.
- **Stand there in 3D.** A street-level view with real terrain and buildings shows whether a hill
  or a house hides the Moon. On a phone, hold it up and look through it.
- **Where your phone points.** On a phone, the map shows the way you face, and lights up when you
  face the Moon.
- **The Moon over the Alps.** See which summits the Moon passes today from where you stand, with
  those hidden behind other mountains left out.
- **A day or a week at a glance.** The Moon's height through the day, with the clouds behind it.
- **Links you can share.** The address holds the place and the time. There is no account and no
  server of our own.

<table>
  <tr>
    <td width="72%"><img src="docs/images/alps.png" alt="From Geneva, the crescent Moon lines up with Mont Blanc; nearby summits glow gold on the map"></td>
    <td width="28%" rowspan="2"><img src="docs/images/phone.png" alt="The same view on a phone: map on top, verdict and Moon card below"></td>
  </tr>
  <tr>
    <td><img src="docs/images/timeline.png" alt="The time panel: the Moon's height over the day, with the range of forecast cloud behind it"></td>
  </tr>
</table>

## Try it

Open **[moon-map-1hz.pages.dev](https://moon-map-1hz.pages.dev)** in any recent browser, on a
computer, tablet or phone. Or start with one of these:

- [The crescent Moon beside Mont Blanc, seen from Geneva](https://moon-map-1hz.pages.dev/?lat=46.2096&lon=6.1503&elev=375&place=Geneva&t=2026-03-15T04:50:00Z)
- [Tromsø on a January day when the Moon never sets](https://moon-map-1hz.pages.dev/?lat=69.65163&lon=18.95586&elev=16&place=Troms%C3%B8&t=2027-01-20T12:00:00Z)

There is more to try, step by step, in the [demo walkthroughs](docs/demo.md). What the site does
with your data is on its [privacy and terms](https://moon-map-1hz.pages.dev/legal) page.

### On your own computer

You need [Node](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io) 12. No API keys are
needed, except for the 3D view: copy [.env.example](.env.example) to `.env` and put a free
[Cesium ion](https://cesium.com/ion/) token in it. Without one, the 3D button stays hidden. The free
plan streams 15 GB a month. Opening the 3D view takes about 11 MB, so that is about 1,300 openings
([scripts/measure-3d.mjs](scripts/measure-3d.mjs) measures it).

```sh
git clone https://github.com/ManuRslf/moon_map.git
cd moon_map
pnpm install
pnpm dev
```

Then open [localhost:5173](http://localhost:5173). The links above work there too, with
`localhost:5173` in place of the site's address.

Phones give their compass only to secure pages. To try it on your phone, run `pnpm dev:phone`, open
the `https://` address it prints on the phone (same Wi-Fi), and accept the warning about the
self-made certificate.

## Can you trust it?

- **The Moon's position** is calculated for your exact spot and height, and tested against
  [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) at 7 sites around the world. It agrees to
  within 1 arcminute, about a thirtieth of the Moon's width. [How it is checked](docs/accuracy.md).
- **The clouds** come from 51 runs of the European weather model (ECMWF). "80% chance of clear sky"
  means 80% of those runs have less than 30% cloud at that hour. The model sees regions about 25 km
  wide, so local fog can escape it. The cloud shapes on the map are drawn; only their amount is
  forecast.
- **The summits** are checked against terrain heights, but not against trees and buildings.

## What's next

- [x] Moon calculations, 2D map, time slider
- [x] Alps alignments
- [x] Weather and clouds, with their uncertainty
- [x] 3D view: the Moon above real terrain and buildings, and the phone's compass
- [ ] Photo planning: when will the Moon stand behind a landmark?
- [x] Online, free to use
- [ ] Works offline

## For developers

TypeScript (strict), React, Vite, MapLibre GL, CesiumJS (loaded only for the 3D view), Zustand and
zod. Everything runs in the browser; there is no backend.

```
src/core/       astronomy, time, geometry: pure TypeScript, no DOM or network
src/providers/  place search, elevation, weather: validated, cached answers
src/features/   the interface, one folder a feature
src/app/        layout, state, links, and the wiring of it all
e2e/            browser tests, with outside services replaced by fixtures
```

Imports only go one way (app → features → providers → core), which ESLint enforces.

| Command                       | What it does                                                   |
| ----------------------------- | -------------------------------------------------------------- |
| `pnpm dev`                    | Development server, also reachable from your local network     |
| `pnpm dev:phone`              | The same over https, so a phone on your network has a compass  |
| `pnpm build`, `pnpm preview`  | Production build, then serve it                                |
| `pnpm test`, `pnpm test:cov`  | Unit tests; with coverage, at least 95% of `src/core`          |
| `pnpm e2e`                    | Browser tests (first: `pnpm exec playwright install chromium`) |
| `pnpm typecheck`, `pnpm lint` | Types; code rules and formatting                               |
| `pnpm fixtures:horizons`      | Fetch the JPL Horizons reference values again (by hand)        |
| `pnpm fixtures:sightlines`    | Fetch the real-terrain sight lines again (by hand)             |
| `pnpm data:alps-peaks`        | Extract the Alpine summits from OpenStreetMap again (by hand)  |

The steps that led to today's app are told in [docs/steps.md](docs/steps.md).

## Data and credits

- **Moon and Sun:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT).
- **Map:** [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org),
  data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), drawn with
  [MapLibre GL JS](https://maplibre.org). Geodesics: [GeographicLib](https://geographiclib.sourceforge.io).
- **Place search:** [GeoNames](https://www.geonames.org) (CC BY 4.0) through [Open-Meteo](https://open-meteo.com).
- **Weather:** ECMWF models through [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- **Elevation:** Copernicus DEM GLO-90 through Open-Meteo (CC BY 4.0).
- **Summits:** © OpenStreetMap contributors. `src/features/alps/alpsPeaks.json` is extracted from
  OpenStreetMap and available under the [ODbL](https://opendatacommons.org/licenses/odbl/).
- **Terrain:** [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), with
  [these sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- **3D view:** Cesium World Terrain and Cesium OSM Buildings (data © OpenStreetMap contributors,
  ODbL) through [Cesium ion](https://cesium.com/platform/cesium-ion/), drawn with
  [CesiumJS](https://cesium.com/platform/cesiumjs/) (Apache 2.0). The 3D view lists the terrain's
  sources under "Data attribution".
- **Compass:** magnetic declination from the
  [World Magnetic Model 2025](https://www.ncei.noaa.gov/products/world-magnetic-model) (NOAA NCEI
  and the British Geological Survey).
- **Font and icons:** [Inter](https://rsms.me/inter/) (OFL 1.1), [Phosphor](https://phosphoricons.com)
  (MIT).

The free Open-Meteo service and Cesium ion's free plan are for non-commercial use.

## License

[PolyForm Noncommercial 1.0.0](LICENSE): read the code, use it, change it and share it for any
noncommercial purpose, as long as you keep the license and its copyright notice. Making money with it
is not allowed. Data and libraries from others keep their own licenses, listed above; in particular
`src/features/alps/alpsPeaks.json` is under the ODbL.
