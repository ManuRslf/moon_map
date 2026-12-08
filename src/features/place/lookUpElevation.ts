import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { describeError } from '../shared/describeError';

/**
 * Fetch the ground elevation at the current observer and apply it — unless the observer was set
 * again meanwhile (moved, or elevation typed): `setObserver` replaces the object and resets the
 * status, so a late answer can never overwrite the user's newer input.
 */
export async function lookUpElevation(provider: ElevationProvider): Promise<void> {
  const { observer: at, setElevationStatus, setElevation } = useAppStore.getState();
  const stillHere = () => useAppStore.getState().observer === at;
  setElevationStatus({ state: 'loading' });
  try {
    const elevationM = await provider.elevationAt(at.latitude, at.longitude);
    if (stillHere()) setElevation(elevationM);
  } catch (error) {
    if (!stillHere()) return;
    setElevationStatus({
      state: 'error',
      message: describeError(error, 'elevation service', 'type the elevation yourself'),
    });
  }
}
