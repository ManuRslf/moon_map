import { createOpenMeteoElevation } from '../providers/elevation/openMeteoElevation';
import { createPhotonGeocoder } from '../providers/geocoding/photon';

/** Composition root: the only place that picks provider implementations. */
export const services = {
  geocoder: createPhotonGeocoder(),
  elevation: createOpenMeteoElevation(),
};
