import { useCallback, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import styles from './Soft.module.css';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** How long what was there takes to fade, ms: words quickly, before the new ones are there. */
const WORDS_LEAVE_MS = 130;
/** A picture stays under the new one until that is in (`arrives` in Soft.module.css). */
const PICTURE_LEAVES_MS = 260;

/** Leaves a picture of `element`, which is about to go, fading in its place. */
function fadeAway(element: HTMLElement, under: boolean) {
  const place = element.parentElement?.firstElementChild;
  if (!place || reducedMotion.matches) return;
  const ghost = element.cloneNode(true) as HTMLElement;
  ghost.className = '';
  for (const named of ghost.querySelectorAll('[id]')) named.removeAttribute('id');
  // Replaced while it was still coming in: it goes from there.
  const { opacity } = getComputedStyle(element);
  place.replaceChildren(ghost);
  const fade = ghost.animate([{ opacity }, { opacity: under ? opacity : 0 }], {
    duration: under ? PICTURE_LEAVES_MS : WORDS_LEAVE_MS,
    fill: 'forwards',
  });
  fade.onfinish = () => ghost.remove();
}

interface SwapProps {
  /** Another `id` is another content: the old one fades out as the new one fades in. */
  id: string;
  /** For a picture without holes: the new one comes in over the old, so nothing shines through. */
  picture?: boolean;
  children: ReactNode;
}

/** Content that changes softly while the time moves, in its place. Takes the new content's room at once. */
export function SoftSwap({ id, picture = false, children }: SwapProps) {
  const shown = useCallback(
    (element: HTMLDivElement | null) =>
      element
        ? () => {
            fadeAway(element, picture);
          }
        : undefined,
    [picture],
  );
  return (
    <div className={styles.swap}>
      <div className={styles.leaving} aria-hidden="true" inert />
      <div key={id} ref={shown} className={styles.shown}>
        {children}
      </div>
    </div>
  );
}

/**
 * As high as its content, and gets there softly. While the time is held it only grows, so that
 * lines coming and going don't make the card go up and down under the finger; let go, it closes up.
 */
export function SoftHeight({ children }: { children: ReactNode }) {
  const box = useCallback((element: HTMLDivElement | null) => {
    const content = element?.firstElementChild;
    if (!content) return;
    const fit = () => {
      const height = Math.ceil(content.getBoundingClientRect().height);
      // Hidden with its card: it keeps its height.
      if (height === 0) return;
      const least = useAppStore.getState().timeHeld ? parseFloat(element.style.height) || 0 : 0;
      element.style.height = `${Math.max(height, least)}px`;
    };
    // On the next frame: here it would resize the card, which others watch (useMapCover), in the
    // middle of a round of watchers, and the browser calls that a loop.
    let frame = 0;
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    sizes.observe(content);
    const stopFollowing = useAppStore.subscribe((now, before) => {
      if (now.timeHeld !== before.timeHeld) fit();
    });
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      stopFollowing();
    };
  }, []);
  return (
    <div ref={box} className={styles.height}>
      <div>{children}</div>
    </div>
  );
}
