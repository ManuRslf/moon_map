# Accuracy

- The Moon's position comes from [Astronomy Engine](https://github.com/cosinekitty/astronomy).
  It is topocentric: computed for your latitude, longitude and elevation, with aberration, on
  the true equator and equinox of date.
- Unit tests compare the app with [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) at 7 sites
  and 33 instants (Paris, Sydney, Quito 2850 m, Mauna Kea 4205 m, Tromsø 69.6° N, Tokyo 2030,
  Greenwich J2000). Each instant is checked airless and refracted. Azimuth, altitude, RA, Dec
  and the phase angle all agree within **1 arcminute** (great-circle). The fixtures and the
  exact queries that produced them are committed in
  [src/core/astro/fixtures/](../src/core/astro/fixtures/).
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
