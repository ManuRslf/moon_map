import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { CompassButton } from '../shared/CompassButton';
import { IconGrab, IconLocate, IconMinus, IconPlus } from '../shared/icons';
import { LoadingMoon } from '../shared/LoadingMoon';
import { canLocate, locate } from '../shared/locate';
import { IconButton } from '../shared/Tip';
import { CompassStatus } from './CompassBeam';
import styles from './MapControls.module.css';
import { NorthMark } from './NorthMark';

interface Props {
  map: MapLibreMap;
  elevation: ElevationProvider;
  /** Whether the Moon can be dragged on the map, and the button that turns it on and off. */
  movingMoon: boolean;
  onMoveMoon: (on: boolean) => void;
  moonButton: RefObject<HTMLButtonElement | null>;
}

/**
 * Zoom, "use my location", "move the Moon", the phone's compass and a north mark. 44 px targets.
 * The location is asked for only on click, and becomes the observer like any other place.
 */
export function MapControls({ map, elevation, movingMoon, onMoveMoon, moonButton }: Props) {
  const [status, setStatus] = useState('');
  const [locating, setLocating] = useState(false);

  async function goWhereIAm() {
    setStatus('');
    setLocating(true);
    setStatus(await locate(elevation));
    setLocating(false);
  }

  return (
    <div className={styles.controls} data-over-map="">
      <div className={styles.group}>
        <IconButton label="Zoom in" className={styles.button} onClick={() => map.zoomIn()}>
          <IconPlus />
        </IconButton>
        <IconButton label="Zoom out" className={styles.button} onClick={() => map.zoomOut()}>
          <IconMinus />
        </IconButton>
      </div>
      {canLocate ? (
        <div className={styles.group}>
          <IconButton
            label="Use my location"
            className={styles.button}
            disabled={locating}
            onClick={() => void goWhereIAm()}
          >
            {locating ? <LoadingMoon /> : <IconLocate />}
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
          <IconGrab />
        </IconButton>
      </div>
      <div className={styles.group}>
        <CompassButton label="Use the compass" className={styles.button} />
      </div>
      <NorthMark map={map} />
      <p className="visually-hidden" aria-live="polite">
        {locating ? 'Finding your location…' : ''}
      </p>
      <p className={styles.status} aria-live="polite">
        {status}
      </p>
      <p className={styles.status} aria-live="polite" data-testid="compass-status">
        <CompassStatus />
      </p>
    </div>
  );
}
