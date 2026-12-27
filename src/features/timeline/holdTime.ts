import { useAppStore } from '../../app/store';

/** Keys at rest this long let the time go, ms: longer than a key held down takes to repeat. */
const KEYS_REST_MS = 700;
let keysRest: ReturnType<typeof setTimeout> | undefined;

/**
 * From a press on what moves the time in an open card until it is let go, the time is held: the
 * map behind the card is sharp meanwhile. With a finger the browser may take the slider over and
 * cancel the pointer at once, so the touch itself says when it ends.
 */
export function holdTime(pointerType: string): void {
  clearTimeout(keysRest);
  const { setTimeHeld } = useAppStore.getState();
  const over = new AbortController();
  const letGo = () => {
    over.abort();
    setTimeHeld(false);
  };
  const ends =
    pointerType === 'touch' ? ['touchend', 'touchcancel'] : ['pointerup', 'pointercancel'];
  for (const type of ends) {
    window.addEventListener(type, letGo, { capture: true, signal: over.signal });
  }
  // The window's own: with `capture` it would also hear the focus moving to the slider it holds.
  window.addEventListener('blur', letGo, { signal: over.signal });
  setTimeHeld(true);
}

/** The same from the keyboard: held from the first key that moves the time until they all rest. */
export function holdTimeByKey(): void {
  clearTimeout(keysRest);
  const { setTimeHeld } = useAppStore.getState();
  setTimeHeld(true);
  keysRest = setTimeout(() => {
    setTimeHeld(false);
  }, KEYS_REST_MS);
}
