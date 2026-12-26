import { useEffect } from 'react';
import { useAppStore, type AppStore } from './store';
import { serializeUrlState } from './urlState';

/**
 * Quiet time before the address bar catches up. Dragging the time slider changes the state many
 * times a second, and browsers rate-limit `history.replaceState`.
 */
const URL_DEBOUNCE_MS = 250;

/** Mirrors the shareable state into the address bar (replaceState: no history spam). */
export function useUrlSync(): void {
  useEffect(() => {
    const write = (s: AppStore) => {
      const search = serializeUrlState(s);
      if (search !== window.location.search) {
        const { history, location } = window;
        history.replaceState(history.state, '', `${location.pathname}${search}`);
      }
    };
    write(useAppStore.getState());
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Write a pending update now (leaving the page, unmounting): never drop the last change.
    const flush = () => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      write(useAppStore.getState());
    };
    const unsubscribe = useAppStore.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        write(useAppStore.getState());
      }, URL_DEBOUNCE_MS);
    });
    window.addEventListener('pagehide', flush);
    // Back closes what is open (useBackCloses): the step it lands on has the address of its time.
    const onPop = () => {
      write(useAppStore.getState());
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('pagehide', flush);
      unsubscribe();
      flush();
    };
  }, []);
}
