import { useSyncExternalStore } from 'react';

/** Follows a media query: true while it matches. */
function useMedia(query: MediaQueryList): boolean {
  return useSyncExternalStore(
    (onChange) => {
      query.addEventListener('change', onChange);
      return () => {
        query.removeEventListener('change', onChange);
      };
    },
    () => query.matches,
  );
}

/** ≥ 768 px: the card and panels sit on the left; below it, the phone layout (top and bottom). */
const tabletUp = window.matchMedia('(min-width: 768px)');

/**
 * A phone, upright or sideways (narrow, or too short for a card beside the map): the map comes
 * alone, and the Moon card with the verdict waits behind "More info".
 */
const compact = window.matchMedia('(max-width: 767px), (max-height: 499px)');

export function useIsTabletUp(): boolean {
  return useMedia(tabletUp);
}

export function useIsCompact(): boolean {
  return useMedia(compact);
}
