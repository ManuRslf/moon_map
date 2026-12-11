import { useSyncExternalStore } from 'react';

/** ≥ 768 px: the card and panels sit on the left; below it, the phone layout (top and bottom). */
const query = window.matchMedia('(min-width: 768px)');

function subscribe(onChange: () => void): () => void {
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
}

export function useIsTabletUp(): boolean {
  return useSyncExternalStore(subscribe, () => query.matches);
}
