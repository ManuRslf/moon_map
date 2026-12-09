import { useLayoutEffect, useRef } from 'react';

/**
 * Moves the shared settings DOM node into this container while it is mounted. The settings are
 * rendered once, through a portal into that node, so switching between the floating panel and
 * the phone sheet (rotating a tablet, resizing) moves them without remounting: typed search text,
 * results and coordinate drafts survive.
 */
export function useSettingsSlot(host: HTMLElement) {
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
