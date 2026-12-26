import { flushSync } from 'react-dom';
import { MOON_CARD_ID, MORE_INFO_ID } from './panels';
import { useAppStore } from './store';

/** Shows the Moon card, whatever hides it, and moves focus to it. */
export function showMoonCard(): void {
  flushSync(() => {
    useAppStore.getState().setOpenPanel(null);
    useAppStore.getState().setMoonInfoOpen(true);
  });
  // On a phone it is still sliding in: the browser must not scroll to where it starts.
  document.getElementById(MOON_CARD_ID)?.focus({ preventScroll: true });
}

/** On a phone: back to the map alone, and to the button that brings the card back. */
export function hideMoonCard(): void {
  flushSync(() => {
    useAppStore.getState().setMoonInfoOpen(false);
  });
  document.getElementById(MORE_INFO_ID)?.focus();
}
