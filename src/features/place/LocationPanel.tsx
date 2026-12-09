import { useAppStore } from '../../app/store';
import { formatCoordinates, formatElevation } from '../shared/format';
import { Panel } from '../shared/Panel';
import panelStyles from '../shared/Panel.module.css';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';
import styles from './LocationPanel.module.css';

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

function Details() {
  const placeName = useAppStore((s) => s.placeName);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <>
      <p className={styles.name}>{placeName ?? 'A point picked on the map or by coordinates'}</p>
      <dl className={panelStyles.pairs}>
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
      </dl>
    </>
  );
}

function LocationSummary() {
  const placeName = useAppStore((s) => s.placeName);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return <>{placeName ?? formatCoordinates(latitude, longitude)}</>;
}

/** Everything about where the observer stands. */
export function LocationPanel() {
  return (
    <Panel id="location" summary={<LocationSummary />}>
      <Details />
    </Panel>
  );
}
