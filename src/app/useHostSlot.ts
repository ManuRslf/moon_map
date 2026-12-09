import { useLayoutEffect, useRef } from 'react';

/**
 * Moves a shared DOM node (`host`) into this container while it is mounted. The settings and the
 * timeline are each rendered once, through a portal into their node, so moving them (the floating
 * panel vs the phone sheet; the settings vs the expanded timeline panel) never remounts them:
 * typed text, search results, the chosen span and focus survive.
 */
export function useHostSlot(host: HTMLElement) {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = slot.current;
    if (!element) return;
    element.appendChild(host);
    return () => {
      if (host.parentNode === element) element.removeChild(host);
    };
  }, [host]);
  return slot;
}
