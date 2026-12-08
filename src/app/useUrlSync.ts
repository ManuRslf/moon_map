import { useEffect } from 'react';
import { useAppStore, type AppStore } from './store';
import { serializeUrlState } from './urlState';

/** Mirrors the shareable state into the address bar (replaceState: no history spam). */
export function useUrlSync(): void {
  useEffect(() => {
    const write = (s: AppStore) => {
      const search = serializeUrlState(s);
      if (search !== window.location.search) {
        window.history.replaceState(null, '', `${window.location.pathname}${search}`);
      }
    };
    write(useAppStore.getState());
    return useAppStore.subscribe(write);
  }, []);
}
