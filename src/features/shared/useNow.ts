import { useSyncExternalStore } from 'react';

const MINUTE_MS = 60_000;
const minute = () => Math.floor(Date.now() / MINUTE_MS);

let shown = { minute: minute(), now: new Date() };

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 10_000);
  // A phone put away stops its timers: the clock is looked at anew when the page is seen again.
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** The clock, to the minute. Only for what is shown: the core takes its time as a parameter. */
export function useNow(): Date {
  return useSyncExternalStore(subscribe, () => {
    if (shown.minute !== minute()) shown = { minute: minute(), now: new Date() };
    return shown.now;
  });
}
