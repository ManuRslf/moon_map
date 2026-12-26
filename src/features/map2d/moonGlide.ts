import { create } from 'zustand';
import { useAppStore, type AppStore } from '../../app/store';
import { moonPosition } from '../../core/astro/moon';
import { createGlide } from './glide';

/** How far from its true direction the Moon is shown while it glides there after a jump in time. */
const useGlideStore = create(() => ({ offsetDeg: 0 }));

export const useMoonGlide = (): number => useGlideStore((s) => s.offsetDeg);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const azimuth = ({ observer, instant, refraction }: AppStore) =>
  moonPosition(observer, instant, { refraction }).azimuthDeg;

/** Glides the Moon after every jump in time. Returns how to stop. */
export function startMoonGlide(): () => void {
  const glide = createGlide({
    now: () => performance.now(),
    requestFrame: (run) => requestAnimationFrame(run),
    cancelFrame: (id) => cancelAnimationFrame(id),
    onOffset: (offsetDeg) => useGlideStore.setState({ offsetDeg }),
  });
  const unsubscribe = useAppStore.subscribe((state, before) => {
    if (state.jumps === before.jumps || reducedMotion.matches) return;
    glide.jump(azimuth(before), azimuth(state));
  });
  return () => {
    unsubscribe();
    glide.stop();
  };
}
