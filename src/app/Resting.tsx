import { Activity, useEffect, useState, type ReactNode } from 'react';

/** A card has shrunk into its button by then, ms (--grow-ms in global.css, and a margin). */
export const LEAVE_MS = 400;

/**
 * The content of a card or panel that hides and comes back. Hidden, it keeps what was typed in it
 * but rests: it no longer follows the time, so the slider has only what is in view to redraw. It
 * rests once the card is gone.
 */
export function Resting({ shown, children }: { shown: boolean; children: ReactNode }) {
  const [gone, setGone] = useState(!shown);
  if (shown && gone) setGone(false);
  useEffect(() => {
    if (shown) return;
    const timer = setTimeout(() => setGone(true), LEAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [shown]);
  return <Activity mode={shown || !gone ? 'visible' : 'hidden'}>{children}</Activity>;
}
