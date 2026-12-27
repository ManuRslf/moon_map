import { useCallback, type RefCallback } from 'react';
import { swipeCloses, swipeKind, toEdge, type SwipeEdge } from './swipe';

/** The speed of a swipe is that of its last moments, ms. */
const SPEED_OVER_MS = 100;

/** Whether something under the finger still scrolls the way the finger would push the card. */
function scrollsFirst(target: Element, card: HTMLElement, edge: SwipeEdge): boolean {
  for (let node: Element | null = target; node && card.contains(node); node = node.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
    const { scrollTop, clientHeight, scrollHeight } = node;
    // A pixel of tolerance: scroll positions can be fractions.
    if (edge === 'bottom' ? scrollTop > 1 : scrollTop + clientHeight < scrollHeight - 1)
      return true;
  }
  return false;
}

/**
 * Lets a finger push the element back to the edge it came from: it follows the finger, and once
 * let go it leaves (`onAway`) or slides back. A finger on a slider, a list or the graph, or one that
 * scrolls the card, does only that. `onAway` must hide the element.
 */
export function useSwipeAway(
  edge: SwipeEdge,
  onAway: () => void,
  enabled: boolean,
): RefCallback<HTMLElement> {
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element || !enabled) return;
      let kind: 'unknown' | 'away' | 'other' = 'other';
      let from = { x: 0, y: 0 };
      let way: { px: number; time: number }[] = [];

      const onStart = (e: TouchEvent) => {
        const [finger] = e.touches;
        if (kind === 'away') letGo();
        kind = 'other';
        if (e.touches.length > 1 || !finger || !(e.target instanceof Element)) return;
        if (e.target.closest('input[type="range"], select, textarea, [data-moves-time]')) return;
        if (scrollsFirst(e.target, element, edge)) return;
        kind = 'unknown';
        from = { x: finger.clientX, y: finger.clientY };
        way = [];
      };
      const onMove = (e: TouchEvent) => {
        const [finger] = e.touches;
        if (kind === 'other' || !finger) return;
        const dx = finger.clientX - from.x;
        const dy = finger.clientY - from.y;
        if (kind === 'unknown') kind = swipeKind(edge, dx, dy);
        if (kind !== 'away') return;
        // The finger is the card's now: it neither scrolls the page nor presses a button.
        if (e.cancelable) e.preventDefault();
        const px = Math.max(0, toEdge(edge, dy));
        way = [
          ...way.filter(({ time }) => e.timeStamp - time <= SPEED_OVER_MS),
          { px, time: e.timeStamp },
        ];
        element.style.transition = 'none';
        element.style.willChange = 'translate';
        element.style.translate = `0 ${edge === 'bottom' ? px : -px}px`;
      };
      /** Hands the card back to its own transitions, from where the finger left it. */
      const letGo = (leaves = false) => {
        element.style.transition = '';
        if (leaves) onAway();
        element.style.translate = '';
        element.style.willChange = '';
      };
      const onEnd = (e: TouchEvent) => {
        if (kind !== 'away') return;
        kind = 'other';
        const last = way.at(-1);
        const first = way.find(({ time }) => e.timeStamp - time <= SPEED_OVER_MS);
        const speed =
          last && first && last.time > first.time
            ? (last.px - first.px) / (last.time - first.time)
            : 0;
        letGo(swipeCloses({ px: last?.px ?? 0, size: element.offsetHeight, speed }));
      };
      const onCancel = () => {
        if (kind === 'away') letGo();
        kind = 'other';
      };

      element.addEventListener('touchstart', onStart, { passive: true });
      element.addEventListener('touchmove', onMove, { passive: false });
      element.addEventListener('touchend', onEnd);
      element.addEventListener('touchcancel', onCancel);
      return () => {
        onCancel();
        element.removeEventListener('touchstart', onStart);
        element.removeEventListener('touchmove', onMove);
        element.removeEventListener('touchend', onEnd);
        element.removeEventListener('touchcancel', onCancel);
      };
    },
    [edge, onAway, enabled],
  );
}
