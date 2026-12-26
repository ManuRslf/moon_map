import { useCallback, useId, type RefCallback } from 'react';
import { coverOf, type CoverSide } from './mapCover';
import { useAppStore } from './store';

/** The map's box: covers are measured from its edges. */
export const MAP_REGION_ID = 'map-region';

/**
 * An element's box in its frame, as laid out: a card still sliding in, or pushed by a finger,
 * counts as in its place.
 */
function boxIn(element: HTMLElement, frame: HTMLElement) {
  let top = 0;
  let left = 0;
  for (
    let node: Element | null = element;
    node instanceof HTMLElement && node !== frame;
    node = node.offsetParent
  ) {
    top += node.offsetTop;
    left += node.offsetLeft;
  }
  return { top, right: left + element.offsetWidth, bottom: top + element.offsetHeight };
}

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
        // Closed (it may still be sliding out), or not rendered: no boxes. (Not checkVisibility():
        // Safari before 17.4 lacks it.)
        if (!frame || element.hidden || element.getClientRects().length === 0) {
          setMapCover(id, null);
          return;
        }
        const whole = { top: 0, left: 0, bottom: frame.offsetHeight };
        setMapCover(id, { side, px: Math.round(coverOf(boxIn(element, frame), side, whole)) });
      };
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      const opening = new MutationObserver(measure);
      opening.observe(element, { attributes: true, attributeFilter: ['hidden'] });
      window.addEventListener('resize', measure);
      return () => {
        observer.disconnect();
        opening.disconnect();
        window.removeEventListener('resize', measure);
        setMapCover(id, null);
      };
    },
    [id, side],
  );
}
