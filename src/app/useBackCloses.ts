import { useEffect } from 'react';
import { createBackStack } from './backStack';
import { closeCard } from './cards';
import { useAppStore } from './store';
import { useHasTouch, useIsCompact } from './screen';

/**
 * On a phone or a tablet, Back (the button or the swipe) closes the card open over the map, and
 * leaves the page only when there is none. With a mouse, Back keeps its usual meaning.
 */
export function useBackCloses(): void {
  const compact = useIsCompact();
  const touch = useHasTouch();
  const cardOpen = useAppStore((s) => s.openCard !== null);
  const open = Number((compact || touch) && cardOpen);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      backStack.popped(e.state);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    backStack.opened(open);
  }, [open]);
}

/** One for the page, like its history. */
const backStack = createBackStack(window.history, closeCard);
