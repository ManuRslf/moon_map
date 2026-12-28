# Moon Map

**Where will the Moon be, and will you be able to see it?** Pick a place and a time: Moon Map shows
the Moon's direction on the map, how high it stands, when it rises and sets, and whether the clouds
are likely to let you see it.

![Moon Map: the full Moon rising over Nice as the Sun sets, with the time locked to the sunset and the days with their Moons at the bottom](docs/images/hero.png)

## What it does

- **A clear answer.** A small picture shows what you will see from there: a bright Moon, fog, rain, or
  a Moon behind the mountains. Its green, amber or red ring says whether it's a good time to look.
  When it isn't, one tap takes you to the next good time.
- **Time under your thumb.** The date and the hour lie on the map as two endless tapes: pull them,
  and everything follows. Every day shows its Moon.
- **Lock it to the sunset.** The sunset is marked in orange over the hours. Hold on to it, slide the
  days, and see which Moon comes with each sunset.
- **The Moon on the map.** Lines show where it is now, where it rises and where it sets. Drag the
  Moon around your place to move through time.
- **Honest clouds.** The map shows as much cloud as the forecast gives, hour by hour. You always see
  the chance and the range, never a single certain number. Past the end of the forecast, it says so.
- **Point your phone at the Moon.** Turn on the compass and the map turns with you. When the Moon is
  straight up on the screen, it is right in front of you.
- **The Moon over the Alps.** See which summits the Moon passes today from where you stand, with
  those hidden behind other mountains left out.
- **Made for a phone in your hand.** The map fills the screen. Cards grow out of their button and
  leave with a swipe, a double tap zooms, and the screen stays on while you use the compass.
- **A day or a week at a glance.** The Moon's height through the day, with the clouds behind it.
- **Easy to share.** One tap sends or copies a link to the place and the moment you are looking at.
- **Yours, without an account.** It opens at the last place you chose, and the few before it are one
  tap away. They are remembered only in your browser. There is no server of our own.

<table>
  <tr>
    <td width="72%"><img src="docs/images/alps.png" alt="From Geneva, the crescent Moon lines up with Mont Blanc; nearby summits glow gold on the map"></td>
    <td width="28%" rowspan="2"><img src="docs/images/phone.png" alt="On a phone: the map alone, with the hours, the sunset and the days to pull at the bottom"></td>
  </tr>
  <tr>
    <td><img src="docs/images/timeline.png" alt="More info: a picture that says whether it is a good time, and the Moon's height over the day with the range of forecast cloud behind it"></td>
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
needed.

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
- [x] Which way your phone points, on the map
- [ ] Photo planning: when will the Moon stand behind a landmark?
- [x] Online, free to use
- [ ] Works offline

## For developers

TypeScript (strict), React, Vite, MapLibre GL, Zustand and zod. Everything runs in the browser; there
is no backend.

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
| `pnpm e2e:safari`             | The same in Safari's engine (first: the same with `webkit`)    |
| `pnpm typecheck`, `pnpm lint` | Types; code rules and formatting                               |
| `pnpm fixtures:horizons`      | Fetch the JPL Horizons reference values again (by hand)        |
| `pnpm fixtures:sightlines`    | Fetch the real-terrain sight lines again (by hand)             |
| `pnpm data:alps-peaks`        | Extract the Alpine summits from OpenStreetMap again (by hand)  |

The browser tests serve the app on port 4173. If it is taken, choose another one:
`E2E_PORT=4199 pnpm e2e`.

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
- **Compass:** magnetic declination from the
  [World Magnetic Model 2025](https://www.ncei.noaa.gov/products/world-magnetic-model) (NOAA NCEI
  and the British Geological Survey).
- **Loading Moon:** drawn in pixels after NASA's
  [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) (Scientific Visualization Studio).
- **Font and icons:** [Jersey 25](https://github.com/scfried/soft-type-jersey) (OFL 1.1),
  [Phosphor](https://phosphoricons.com) (MIT).

The free Open-Meteo service is for non-commercial use.

## License

[PolyForm Noncommercial 1.0.0](LICENSE): read the code, use it, change it and share it for any
noncommercial purpose, as long as you keep the license and its copyright notice. Making money with it
is not allowed. Data and libraries from others keep their own licenses, listed above; in particular
`src/features/alps/alpsPeaks.json` is under the ODbL.
