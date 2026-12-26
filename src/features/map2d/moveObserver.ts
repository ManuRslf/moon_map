import { useAppStore } from '../../app/store';
import { roundObserver } from '../../app/urlState';
import { normalizeAngle } from '../../core/geo/angles';
import type { GeoPoint } from '../../core/types';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { lookUpElevation } from '../shared/lookUpElevation';

/** The place goes where the map was tapped, or its marker dropped. */
export function moveObserver({ latitude, longitude }: GeoPoint, elevation: ElevationProvider) {
  const { observer: current, setObserver } = useAppStore.getState();
  const next = roundObserver({
    latitude,
    longitude: normalizeAngle(longitude + 180) - 180,
    elevationM: 0,
  });
  // Dropped on its own spot: nothing changes.
  if (next.latitude === current.latitude && next.longitude === current.longitude) return;
  setObserver(next, null, { elevationKnown: false, source: 'map' });
  void lookUpElevation(elevation);
}
