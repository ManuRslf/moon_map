import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { lookUpElevation } from './lookUpElevation';

export const canLocate = 'geolocation' in navigator;

function failure(error: GeolocationPositionError): string {
  return error.code === error.PERMISSION_DENIED
    ? 'Location access is off. Allow it in the browser’s site settings, or search for a place.'
    : 'Couldn’t get your location. Try again, or search for a place.';
}

/**
 * Asks the device where it is, only when the user says so, and makes that the observer's place like any other.
 * Resolves to what went wrong, or to nothing. Meanwhile the place's pin is the loading Moon.
 */
export function locate(elevation: ElevationProvider): Promise<string> {
  const { setFindingPlace } = useAppStore.getState();
  setFindingPlace(true);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        setFindingPlace(false);
        useAppStore
          .getState()
          .setObserver({ latitude, longitude, elevationM: 0 }, null, { elevationKnown: false });
        void lookUpElevation(elevation);
        resolve('');
      },
      (error) => {
        setFindingPlace(false);
        resolve(failure(error));
      },
      { maximumAge: 600_000, timeout: 15_000 },
    );
  });
}
