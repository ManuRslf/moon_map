import { useCallback, type RefCallback } from 'react';
import { MAP_REGION_ID } from './useMapCover';

/**
 * Keeps a button's size in `--<name>-width` and `--<name>-height` for the card that grows out of it
 * (overlay.module.css). A hidden button keeps its last size.
 */
export function useButtonSize(name: 'place' | 'info'): RefCallback<HTMLElement> {
  return useCallback(
    (button: HTMLElement | null) => {
      if (!button) return;
      const sizes = new ResizeObserver(() => {
        const { offsetWidth: width, offsetHeight: height } = button;
        const style = document.getElementById(MAP_REGION_ID)?.style;
        if (width === 0 || !style) return;
        style.setProperty(`--${name}-width`, `${width}px`);
        style.setProperty(`--${name}-height`, `${height}px`);
      });
      sizes.observe(button);
      return () => {
        sizes.disconnect();
      };
    },
    [name],
  );
}
