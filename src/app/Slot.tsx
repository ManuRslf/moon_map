import { useCallback, type HTMLAttributes } from 'react';
import type { CoverSide } from './mapCover';
import styles from './overlay.module.css';
import { useIsCompact } from './screen';
import type { SwipeEdge } from './swipe';
import { useMapCover } from './useMapCover';
import { useSwipeAway } from './useSwipeAway';

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** The edge its button is at: on a phone, a swipe that way closes it. */
  edge: SwipeEdge;
  /** The side of the map it covers; without one the map stays as it is behind it. */
  cover?: CoverSide | undefined;
  shown: boolean;
  /** Hides it: a finger on a phone pushed it away. */
  onSwipeAway: () => void;
}

/**
 * The place of a card over the map: always mounted, hidden while closed. The glass in it
 * (`growsFrom…` in overlay.module.css) grows out of the card's button and shrinks back into it.
 */
export function Slot({ edge, cover, shown, onSwipeAway, className, ...rest }: Props) {
  const compact = useIsCompact();
  const report = useMapCover(cover ?? 'bottom');
  const swipe = useSwipeAway(edge, onSwipeAway, compact);
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      const cleanUps = [cover && report(element), swipe(element)];
      return () => {
        for (const cleanUp of cleanUps) cleanUp?.();
      };
    },
    [cover, report, swipe],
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
