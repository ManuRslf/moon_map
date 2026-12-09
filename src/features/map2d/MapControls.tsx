import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';
import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import controls from '../shared/controls.module.css';
import { IconLocate, IconMinus, IconPlus } from '../shared/icons';
import { lookUpElevation } from '../shared/lookUpElevation';
import styles from './MapControls.module.css';

const LOCATING = 'Finding your location…';

function locationError(error: GeolocationPositionError): string {
  return error.code === error.PERMISSION_DENIED
    ? 'Location access is off. Allow it in the browser’s site settings, or search for a place.'
    : 'Couldn’t get your location. Try again, or search for a place.';
}

interface Props {
  map: MapLibreMap;
  elevation: ElevationProvider;
}

/**
 * Zoom, "use my location" and a north mark (the map is locked north-up, so there is nothing for a
 * compass to reset). 44 px targets. The location is asked for only on click and never leaves the
 * browser: it becomes the observer like any other place.
 */
export function MapControls({ map, elevation }: Props) {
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
    <div className={styles.controls}>
      <div className={styles.group}>
        <button
          type="button"
          className={controls.iconButton}
          aria-label="Zoom in"
          onClick={() => map.zoomIn()}
        >
          <IconPlus />
        </button>
        <button
          type="button"
          className={controls.iconButton}
          aria-label="Zoom out"
          onClick={() => map.zoomOut()}
        >
          <IconMinus />
        </button>
      </div>
      {canLocate ? (
        <div className={styles.group}>
          <button
            type="button"
            className={controls.iconButton}
            aria-label="Use my location"
            disabled={status === LOCATING}
            onClick={locate}
          >
            <IconLocate />
          </button>
        </div>
      ) : null}
      <span className={styles.north} role="img" aria-label="North is up">
        N
      </span>
      <p className={styles.status} aria-live="polite">
        {status}
      </p>
    </div>
  );
}
