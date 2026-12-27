import type { ReactNode } from 'react';
import { GlassPanel } from '../features/shared/GlassPanel';
import { CARD_IDS, closeCard } from './cards';
import overlay from './overlay.module.css';
import { Resting } from './Resting';
import { Slot } from './Slot';
import { useAppStore } from './store';

/**
 * The card the place grows into (PlacePill), over its button at the top left. Always mounted: typed
 * text survives closing it. The map stays as it is behind it: a place chosen is flown to next.
 */
export function PlaceSlot({
  className,
  children,
}: {
  className?: string | undefined;
  children: ReactNode;
}) {
  const shown = useAppStore((s) => s.openCard === 'place');
  return (
    <Slot
      edge="top"
      shown={shown}
      onSwipeAway={closeCard}
      id={CARD_IDS.place.card}
      role="dialog"
      aria-label="Place"
      className={className}
    >
      <GlassPanel variant="overlay" className={overlay.growsFromPlace}>
        <Resting shown={shown}>{children}</Resting>
      </GlassPanel>
    </Slot>
  );
}
