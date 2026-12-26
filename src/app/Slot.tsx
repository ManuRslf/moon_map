import { useCallback, type HTMLAttributes } from 'react';
import type { CoverSide } from './mapCover';
import styles from './overlay.module.css';
import { useIsCompact } from './useIsTabletUp';
import { useMapCover } from './useMapCover';
import { useSwipeAway } from './useSwipeAway';

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** The edge of the map it covers and, on a phone, slides from and back to. */
  side: CoverSide;
  shown: boolean;
  /** Hides it: a finger on a phone pushed it away. */
  onSwipeAway: () => void;
}

/**
 * The place of a card or panel over the map: always mounted, hidden while closed, and reported as
 * covering the map while shown. On a phone it slides in and out, and a swipe closes it.
 */
export function Slot({ side, shown, onSwipeAway, className, ...rest }: Props) {
  const compact = useIsCompact();
  const cover = useMapCover(side);
  const swipe = useSwipeAway(side, onSwipeAway, compact);
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      const cleanUps = [cover(element), swipe(element)];
      return () => {
        for (const cleanUp of cleanUps) cleanUp?.();
      };
    },
    [cover, swipe],
  );
  return (
    <div
      ref={ref}
      hidden={!shown}
      className={className ? `${styles.slot} ${className}` : styles.slot}
      {...rest}
    />
  );
}
