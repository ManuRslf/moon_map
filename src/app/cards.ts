import { flushSync } from 'react-dom';
import { useAppStore } from './store';

/**
 * A card that opens over the map. One at a time, and all alike: behind it the map blurs a little,
 * a tap there, Esc and Back close it (Backdrop, useBackCloses). A new card needs its name here.
 */
export type CardName = 'place' | 'info' | 'settings';

/** Each card and the button that opens it. */
export const CARD_IDS: Record<CardName, { card: string; button: string }> = {
  place: { card: 'place-card', button: 'place-pill' },
  info: { card: 'moon-card', button: 'more-info' },
  settings: { card: 'settings-menu', button: 'settings-button' },
};

/** Opens a card, on the page at once: something in it can take focus. */
export function openCard(card: CardName): void {
  flushSync(() => {
    useAppStore.getState().setOpenCard(card);
  });
}

/** Closes the card that is open and hands focus back to its button, unless it is elsewhere. */
export function closeCard(): void {
  const { openCard: open, setOpenCard } = useAppStore.getState();
  if (open === null) return;
  const { card, button } = CARD_IDS[open];
  const active = document.activeElement;
  const inCard =
    !active || active === document.body || document.getElementById(card)?.contains(active);
  flushSync(() => {
    setOpenCard(null);
  });
  if (inCard) document.getElementById(button)?.focus({ preventScroll: true });
}

/** A place was chosen: closes its card, but not one opened since. */
export function closePlace(): void {
  if (useAppStore.getState().openCard === 'place') closeCard();
}

/** Shows the Moon card and moves focus to it. */
export function openInfo(): void {
  openCard('info');
  // It is still growing: the browser must not scroll to where it starts.
  document.getElementById(CARD_IDS.info.card)?.focus({ preventScroll: true });
}
