import { useEffect } from 'react';
import { useAppStore } from '../../app/store';
import { timeZoneAt } from '../../core/time/zone';
import { buzz, knock, restSound, wakeSound } from '../shared/feel';
import { tickBetween, type TickKind } from './tickBetween';

/** What each is like: pitch (Hz), loudness, length (s), and how long the phone vibrates (ms). */
const TICKS: Record<TickKind, readonly [number, number, number, number]> = {
  day: [1500, 0.13, 0.022, 9],
  hour: [1250, 0.1, 0.02, 9],
  quarter: [1900, 0.045, 0.014, 5],
};
/** Ticks nearer than this run into one another, ms; up to the second they are softer. */
const LEAST_GAP_MS = 32;
const CALM_GAP_MS = 110;

/** A soft tick, and a light vibration, as the time slides past a day, an hour or a quarter. */
export function SlideTick() {
  useEffect(() => {
    let last = 0;
    const unsubscribe = useAppStore.subscribe((state, before) => {
      // Slid, not set in one go.
      if (state.instant === before.instant || state.jumps !== before.jumps) return;
      if (!state.tickSound && !state.vibration) return;
      const since = performance.now() - last;
      if (since < LEAST_GAP_MS) return;
      const { latitude, longitude } = state.observer;
      const kind = tickBetween(before.instant, state.instant, timeZoneAt(latitude, longitude));
      if (!kind) return;
      last = performance.now();
      const [pitch, loudness, seconds, ms] = TICKS[kind];
      knock(pitch, loudness * Math.min(1, Math.max(0.35, since / CALM_GAP_MS)), seconds);
      buzz(ms);
    });
    const onHide = () => {
      if (document.hidden) restSound();
    };
    // Both: some browsers count only the end of a touch as a press.
    window.addEventListener('pointerdown', wakeSound, { passive: true });
    window.addEventListener('pointerup', wakeSound, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', wakeSound);
      window.removeEventListener('pointerup', wakeSound);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);
  return null;
}
