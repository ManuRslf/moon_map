import { createOpenMeteoElevation } from '../providers/elevation/openMeteoElevation';
import { createPhotonGeocoder } from '../providers/geocoding/photon';
import { createTerrariumTerrain } from '../providers/terrain/terrarium';
import { createOpenMeteoWeather } from '../providers/weather/openMeteoWeather';

/** Composition root: the only place that picks provider implementations. */
export const services = {
  geocoder: createPhotonGeocoder(),
  elevation: createOpenMeteoElevation(),
  terrain: createTerrariumTerrain(),
  weather: createOpenMeteoWeather(),
};
