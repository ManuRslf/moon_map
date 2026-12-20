import { flushSync } from 'react-dom';
import { IconInfo } from '../features/shared/icons';
import styles from './MoreInfo.module.css';
import { useAppStore } from './store';
import { useIsCompact } from './useIsTabletUp';
import { useMapCover } from './useMapCover';

export const MORE_INFO_ID = 'more-info';

/**
 * On a phone, upright or sideways, the map comes alone: this button at the bottom right brings the
 * Moon card, with the verdict, and focus moves to it. Hidden while the card or a pill's panel is
 * shown. Reported as covering the map's bottom edge, so the credit line stays above it.
 */
export function MoreInfo() {
  const compact = useIsCompact();
  const shown = useAppStore((s) => !s.moonInfoOpen && s.openPanel === null);
  const cover = useMapCover('bottom');
  return (
    <button
      ref={cover}
      id={MORE_INFO_ID}
      type="button"
      className={styles.button}
      hidden={!compact || !shown}
      aria-controls="moon-card"
      onClick={() => {
        flushSync(() => {
          useAppStore.getState().setMoonInfoOpen(true);
        });
        document.getElementById('moon-card')?.focus();
      }}
    >
      <IconInfo />
      More info
    </button>
  );
}
