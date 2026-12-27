import { useEffect } from 'react';
import styles from './Backdrop.module.css';
import { closeCard } from './cards';
import { useAppStore } from './store';

/**
 * Behind whichever card is open: the map and all that is on it, a little blurred. A tap there closes
 * the card and does nothing else (it never moves the observer), and so does Esc. While the time is held in the
 * card the map is sharp: it is what one looks at then.
 */
export function Backdrop() {
  const card = useAppStore((s) => s.openCard);
  const clear = useAppStore((s) => s.timeHeld);

  useEffect(() => {
    // The Settings menu is a popover: Esc closes it by itself.
    if (card === null || card === 'settings') return;
    // A tooltip handles its own Esc first (and stops it there). Taking the key also stops the
    // browser's own Esc in a search field, which would empty it: typed text survives closing.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      closeCard();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [card]);

  return (
    <div
      className={styles.backdrop}
      data-testid="backdrop"
      data-open={card !== null}
      data-clear={clear}
      aria-hidden="true"
      onClick={closeCard}
    />
  );
}
