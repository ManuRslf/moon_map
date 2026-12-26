/**
 * Keeps the phone's screen on until the function it returns is called. Browsers let go whenever
 * the page is hidden, so it asks again each time the page shows. Where that is not possible (an
 * older browser, a low battery) the screen sleeps as usual.
 */
export function keepAwake(): () => void {
  if (!('wakeLock' in navigator)) return () => undefined;
  let lock: WakeLockSentinel | null = null;
  let over = false;
  const letGo = (held: WakeLockSentinel | null) => {
    held?.release().catch(() => undefined);
  };
  const ask = () => {
    if (document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(
      (got) => {
        letGo(over ? got : lock);
        lock = over ? null : got;
      },
      () => undefined,
    );
  };
  ask();
  document.addEventListener('visibilitychange', ask);
  return () => {
    over = true;
    document.removeEventListener('visibilitychange', ask);
    letGo(lock);
    lock = null;
  };
}
