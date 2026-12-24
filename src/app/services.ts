import { createOpenMeteoElevation } from '../providers/elevation/openMeteoElevation';
import { createOpenMeteoGeocoder } from '../providers/geocoding/openMeteoGeocoding';
import { createTerrariumTerrain } from '../providers/terrain/terrarium';
import { createOpenMeteoWeather } from '../providers/weather/openMeteoWeather';

/** Composition root: the only place that picks provider implementations. */
export const services = {
  geocoder: createOpenMeteoGeocoder(),
  elevation: createOpenMeteoElevation(),
  terrain: createTerrariumTerrain(),
  weather: createOpenMeteoWeather(),
};
