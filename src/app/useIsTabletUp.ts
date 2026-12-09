import { useSyncExternalStore } from 'react';

/** ≥ 768 px: settings float over the map; below it they live in a bottom sheet. */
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
