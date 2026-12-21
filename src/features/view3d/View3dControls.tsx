import { useAppStore } from '../../app/store';
import { CompassButton } from '../shared/CompassButton';
import { IconMinus, IconPlus } from '../shared/icons';
import { IconButton } from '../shared/Tip';
import styles from '../shared/viewControls.module.css';

/** One step of the zoom buttons. */
export const ZOOM_STEP = 1.25;

interface Props {
  onZoom: (factor: number) => void;
  /** The phone's view is about to stop: keep looking where it looked. */
  onCompassOff: () => void;
  /** "Loading 3D…", or what the compass is doing: '' when there is nothing to say. */
  status: string;
}

/** The 3D view's round buttons, in the same places as the map's. */
export function View3dControls({ onZoom, onCompassOff, status }: Props) {
  return (
    <div className={styles.controls}>
      <div className={styles.group}>
        <IconButton label="Zoom in" className={styles.button} onClick={() => onZoom(ZOOM_STEP)}>
          <IconPlus />
        </IconButton>
        <IconButton
          label="Zoom out"
          className={styles.button}
          onClick={() => onZoom(1 / ZOOM_STEP)}
        >
          <IconMinus />
        </IconButton>
      </div>
      <div className={styles.group}>
        <IconButton
          label="Show the map"
          className={`${styles.button} ${styles.viewSwitch}`}
          onClick={() => useAppStore.getState().setView('2d')}
        >
          2D
        </IconButton>
      </div>
      <div className={styles.group}>
        <CompassButton
          label="Look through the phone"
          className={styles.button}
          beforeOff={onCompassOff}
        />
      </div>
      <p className={styles.status} aria-live="polite" data-testid="view3d-status">
        {status}
      </p>
    </div>
  );
}
