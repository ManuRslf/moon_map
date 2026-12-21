import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';
import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { CompassButton } from '../shared/CompassButton';
import { IconLocate, IconMinus, IconMoon, IconNorth, IconPlus } from '../shared/icons';
import { lookUpElevation } from '../shared/lookUpElevation';
import { IconButton } from '../shared/Tip';
import styles from '../shared/viewControls.module.css';

const LOCATING = 'Finding your location…';

function locationError(error: GeolocationPositionError): string {
  return error.code === error.PERMISSION_DENIED
    ? 'Location access is off. Allow it in the browser’s site settings, or search for a place.'
    : 'Couldn’t get your location. Try again, or search for a place.';
}

interface Props {
  map: MapLibreMap;
  elevation: ElevationProvider;
  /** Whether the Moon can be dragged on the map, and the button that turns it on and off. */
  movingMoon: boolean;
  onMoveMoon: (on: boolean) => void;
  moonButton: RefObject<HTMLButtonElement | null>;
  /** "Pointing ESE", "Facing the Moon", or why the compass is off: '' when it is off. */
  compassStatus: string;
  /** This build has the 3D view (a Cesium ion token): show its button. */
  can3d: boolean;
}

/**
 * Zoom, the 3D view, "use my location", "move the Moon", the compass and a north mark (the map is locked north-up, so there is nothing for a
 * compass to reset). 44 px targets. The location is asked for only on click, and
 * becomes the observer like any other place.
 */
export function MapControls({
  map,
  elevation,
  movingMoon,
  onMoveMoon,
  moonButton,
  compassStatus,
  can3d,
}: Props) {
  const [status, setStatus] = useState('');
  const canLocate = 'geolocation' in navigator;

  function locate() {
    setStatus(LOCATING);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setStatus('');
        useAppStore
          .getState()
          .setObserver(
            { latitude: coords.latitude, longitude: coords.longitude, elevationM: 0 },
            null,
            {
              elevationKnown: false,
            },
          );
        void lookUpElevation(elevation);
      },
      (error) => {
        setStatus(locationError(error));
      },
      { maximumAge: 600_000, timeout: 15_000 },
    );
  }

  return (
    <div className={styles.controls} data-arrow-moves="left">
      <div className={styles.group}>
        <IconButton label="Zoom in" className={styles.button} onClick={() => map.zoomIn()}>
          <IconPlus />
        </IconButton>
        <IconButton label="Zoom out" className={styles.button} onClick={() => map.zoomOut()}>
          <IconMinus />
        </IconButton>
      </div>
      {can3d ? (
        <div className={styles.group}>
          <IconButton
            label="Show the 3D view"
            className={`${styles.button} ${styles.viewSwitch}`}
            onClick={() => useAppStore.getState().setView('3d')}
          >
            3D
          </IconButton>
        </div>
      ) : null}
      {canLocate ? (
        <div className={styles.group}>
          <IconButton
            label="Use my location"
            className={styles.button}
            disabled={status === LOCATING}
            onClick={locate}
          >
            <IconLocate />
          </IconButton>
        </div>
      ) : null}
      <div className={styles.group}>
        <IconButton
          ref={moonButton}
          label="Move the Moon"
          className={styles.button}
          aria-pressed={movingMoon}
          onClick={() => onMoveMoon(!movingMoon)}
        >
          <IconMoon />
        </IconButton>
      </div>
      <div className={styles.group}>
        <CompassButton label="Use the compass" className={styles.button} />
      </div>
      <span className={styles.north} role="img" aria-label="North is up">
        <IconNorth />N
      </span>
      <p className={styles.status} aria-live="polite">
        {status}
      </p>
      <p className={styles.status} aria-live="polite" data-testid="compass-status">
        {compassStatus}
      </p>
    </div>
  );
}
