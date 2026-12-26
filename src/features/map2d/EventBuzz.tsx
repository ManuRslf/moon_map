import { useEffect, useRef } from 'react';
import { useAppStore } from '../../app/store';
import { useMoonSky } from '../shared/moonSky';
import { passedEvent } from '../shared/passedEvent';

/** Just felt, ms. */
const BUZZ_MS = 15;

/**
 * A tiny buzz as the time slides past a moonrise or a moonset (the slider, the Moon dragged round),
 * on phones that allow it: Android's do, iPhones don't. Not on a jump, nor for another place.
 */
export function EventBuzz() {
  const { next } = useMoonSky();
  const observer = useAppStore((s) => s.observer);
  const refraction = useAppStore((s) => s.refraction);
  const jumps = useAppStore((s) => s.jumps);
  const last = useRef({ next, observer, refraction, jumps });
  useEffect(() => {
    const was = last.current;
    last.current = { next, observer, refraction, jumps };
    const slid = was.observer === observer && was.refraction === refraction && was.jumps === jumps;
    if (slid && passedEvent(was.next, next) && 'vibrate' in navigator) navigator.vibrate(BUZZ_MS);
  }, [next, observer, refraction, jumps]);
  return null;
}
