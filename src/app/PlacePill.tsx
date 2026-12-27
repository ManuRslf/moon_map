import { useCallback, useRef } from 'react';
import { formatCoordinates } from '../features/shared/format';
import { IconPlace } from '../features/shared/icons';
import { LoadingMoon } from '../features/shared/LoadingMoon';
import { CARD_IDS, closeCard, openCard } from './cards';
import pill from './Pill.module.css';
import styles from './PlacePill.module.css';
import { useIsCompact } from './screen';
import { useAppStore } from './store';
import { useButtonSize } from './useButtonSize';
import { useMapCover } from './useMapCover';

const { card: CARD_ID, button: PILL_ID } = CARD_IDS.place;

function PlaceText() {
  const placeName = useAppStore((s) => s.placeName);
  const chosen = useAppStore((s) => s.placeChosen);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <span data-testid="place-name" className={chosen ? undefined : styles.invite}>
      {chosen ? (placeName ?? formatCoordinates(latitude, longitude)) : 'Pick a place'}
    </span>
  );
}

/**
 * The pin, which stays as the start of the card's search field; a small Moon going through its phases
 * while a place is looked for or flown to.
 */
function Pin() {
  const busy = useAppStore((s) => s.findingPlace || s.mapFlying);
  return (
    <span className={styles.pin}>
      <span className={pill.icon}>{busy ? <LoadingMoon /> : <IconPlace />}</span>
    </span>
  );
}

/**
 * The place: at the top of the map on a phone, right above the date and the time on a wider screen,
 * where it makes way for More info with them. Pressing it opens the card that changes it, out of its
 * own glow (PlaceSlot).
 * Opened from the keyboard or a mouse, the search field takes focus; opened by a tap it does not:
 * on a touch screen a focused field pops up the keyboard over the map.
 */
export function PlacePill({ className }: { className?: string | undefined }) {
  const open = useAppStore((s) => s.openCard === 'place');
  const away = useAppStore((s) => s.openCard === 'info');
  const compact = useIsCompact();
  const pointerType = useRef('');
  const cover = useMapCover(compact ? 'top' : 'bottom', { floating: !compact });
  const size = useButtonSize('place');
  const ref = useCallback(
    (element: HTMLButtonElement | null) => {
      const cleanUps = [cover(element), size(element)];
      return () => {
        for (const cleanUp of cleanUps) cleanUp?.();
      };
    },
    [cover, size],
  );
  return (
    <header className={`${styles.bar} ${className ?? ''}`} data-open={open} data-away={away}>
      <button
        ref={ref}
        id={PILL_ID}
        type="button"
        className={styles.pill}
        aria-expanded={open}
        aria-controls={CARD_ID}
        onPointerDown={(e) => {
          pointerType.current = e.pointerType;
        }}
        onClick={(e) => {
          if (open) {
            closeCard();
            return;
          }
          openCard('place');
          // A click from the keyboard has no pointer.
          const tap = e.detail !== 0 && ['touch', 'pen'].includes(pointerType.current);
          if (!tap)
            document
              .getElementById(CARD_ID)
              ?.querySelector('input')
              ?.focus({ preventScroll: true });
        }}
      >
        <span className={styles.shade} />
        <Pin />
        <span className="visually-hidden">Place: </span>
        <span className={styles.text}>
          <PlaceText />
        </span>
      </button>
    </header>
  );
}
