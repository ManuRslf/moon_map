import { useCallback, useId, type RefCallback } from 'react';
import { coverOf, type CoverSide } from './mapCover';
import { useAppStore } from './store';

/** The map's box: covers are measured from its edges. */
export const MAP_REGION_ID = 'map-region';

/**
 * Reports to the store how far the element reaches into the map from `side`, while it is shown
 * (resizes included), and withdraws it once hidden or unmounted. The map pads its camera by it.
 * The element is marked `data-map-cover="<side>"`.
 */
export function useMapCover(side: CoverSide): RefCallback<HTMLElement> {
  const id = useId();
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      element.dataset.mapCover = side;
      const { setMapCover } = useAppStore.getState();
      const measure = () => {
        const frame = document.getElementById(MAP_REGION_ID);
        // Not rendered (hidden, or inside something hidden): no boxes. (Not checkVisibility():
        // Safari before 17.4 lacks it.)
        if (!frame || element.getClientRects().length === 0) {
          setMapCover(id, null);
          return;
        }
        const reach = coverOf(element.getBoundingClientRect(), side, frame.getBoundingClientRect());
        setMapCover(id, { side, px: Math.round(reach) });
      };
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      window.addEventListener('resize', measure);
      return () => {
        observer.disconnect();
        window.removeEventListener('resize', measure);
        setMapCover(id, null);
      };
    },
    [id, side],
  );
}
