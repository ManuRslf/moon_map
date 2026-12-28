import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { SlideTick } from '../features/timeline/SlideTick';
import { TimeTapes } from '../features/timeline/TimeTapes';
import { Resting } from './Resting';
import { useIsCompact } from './screen';
import { useAppStore } from './store';
import styles from './TimeBar.module.css';
import { useMapCover } from './useMapCover';

/**
 * The date and the time, at the bottom of the map on every screen: no box, only the soft dark fade
 * the map has there (MoonMap). They make way for More info, which has its own time slider.
 */
export function TimeBar() {
  const shown = useAppStore((s) => s.openCard !== 'info');
  // Beside the card on a wide screen the map stays still: the room they leave stays theirs.
  const cover = useMapCover('bottom', { floating: true, keepsRoom: !useIsCompact() });
  return (
    <div className={styles.bar} hidden={!shown}>
      {/* For every way the time slides: the one in More info too. */}
      <SlideTick />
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
