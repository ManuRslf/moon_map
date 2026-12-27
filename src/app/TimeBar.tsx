import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { TimeTapes } from '../features/timeline/TimeTapes';
import { Resting } from './Resting';
import { useAppStore } from './store';
import styles from './TimeBar.module.css';
import { useMapCover } from './useMapCover';

/**
 * The date and the time, at the bottom of the map on every screen: no box, only the soft dark fade
 * the map has there (MoonMap). They make way for More info, which has its own time slider.
 */
export function TimeBar() {
  const shown = useAppStore((s) => s.openCard !== 'info');
  const cover = useMapCover('bottom', true);
  return (
    <div className={styles.bar} hidden={!shown}>
      <div ref={cover} hidden={!shown} className={styles.tapes}>
        <Resting shown={shown}>
          <ComputeBoundary>
            <TimeTapes />
          </ComputeBoundary>
        </Resting>
      </div>
    </div>
  );
}
