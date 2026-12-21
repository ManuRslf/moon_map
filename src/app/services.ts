import { createOpenMeteoElevation } from '../providers/elevation/openMeteoElevation';
import { createOpenMeteoGeocoder } from '../providers/geocoding/openMeteoGeocoding';
import { scene3dSourcesFrom } from '../providers/scene3d/scene3dSources';
import { createTerrariumTerrain } from '../providers/terrain/terrarium';
import { createOpenMeteoWeather } from '../providers/weather/openMeteoWeather';

/** Composition root: the only place that picks provider implementations. */
export const services = {
  geocoder: createOpenMeteoGeocoder(),
  elevation: createOpenMeteoElevation(),
  terrain: createTerrariumTerrain(),
  weather: createOpenMeteoWeather(),
  /** The 3D view's ground and buildings; null when this build has none (no 3D button). */
  scene3d: scene3dSourcesFrom(import.meta.env),
};
