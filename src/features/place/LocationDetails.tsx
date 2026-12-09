import { useAppStore } from '../../app/store';
import { formatCoordinates, formatElevation } from '../shared/format';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';

function Elevation() {
  const elevationM = useAppStore((s) => s.observer.elevationM);
  const known = useAppStore((s) => s.elevationKnown);
  const status = useAppStore((s) => s.elevationStatus.state);
  const units = useAppStore((s) => s.units);
  if (!known) {
    return status === 'loading' ? 'Looking it up…' : 'Not known: computed for sea level';
  }
  return elevationM < 0
    ? `${formatElevation(-elevationM, units)} below sea level`
    : formatElevation(elevationM, units);
}

/** Where the observer stands, as rows of a details list (the app puts them in the Moon panel). */
export function LocationDetails() {
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <>
      <div>
        <dt>Coordinates</dt>
        <dd>{formatCoordinates(latitude, longitude)}</dd>
      </div>
      <div>
        <dt>
          <Term tip={TERMS.elevation}>Elevation</Term>
        </dt>
        <dd data-testid="elevation">
          <Elevation />
        </dd>
      </div>
    </>
  );
}
