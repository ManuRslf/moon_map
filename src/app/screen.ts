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

/** A phone held upright: a card takes the whole width. Anywhere else the map shows beside it. */
const upright = window.matchMedia('(max-width: 767px) and (min-height: 500px)');

/** A phone, upright or sideways: a swipe closes a card. */
const compact = window.matchMedia('(max-width: 767px), (max-height: 499px)');

/** A touch screen as the main pointer: phones and tablets, where a compass may be. */
const coarse = window.matchMedia('(pointer: coarse)');

export function useHasTouch(): boolean {
  return useMedia(coarse);
}

export function useIsUpright(): boolean {
  return useMedia(upright);
}

export function useIsCompact(): boolean {
  return useMedia(compact);
}
