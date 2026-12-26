import { useEffect } from 'react';
import { createBackStack } from './backStack';
import { hideMoonCard } from './moonCardFocus';
import { SETTINGS_MENU_ID } from './panels';
import { useAppStore } from './store';
import { useHasTouch, useIsCompact } from './useIsTabletUp';

/** Settings and a pill's panel never show together; under them, on a phone, the Moon card. */
function closeTop() {
  const { settingsOpen, openPanel, setOpenPanel } = useAppStore.getState();
  if (settingsOpen) document.getElementById(SETTINGS_MENU_ID)?.hidePopover();
  else if (openPanel !== null) setOpenPanel(null);
  else hideMoonCard();
}

/**
 * On a phone or a tablet, Back (the button or the swipe) closes what is open over the map, and
 * leaves the page only when nothing is. With a mouse, Back keeps its usual meaning.
 */
export function useBackCloses(): void {
  const compact = useIsCompact();
  const touch = useHasTouch();
  const cardOpen = useAppStore((s) => s.moonInfoOpen);
  const panelOpen = useAppStore((s) => s.settingsOpen || s.openPanel !== null);
  const open = compact || touch ? Number(compact && cardOpen) + Number(panelOpen) : 0;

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
const backStack = createBackStack(window.history, closeTop);
