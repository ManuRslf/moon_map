import { useCallback, useState, type RefCallback } from 'react';
import type { Size } from './labelLayout';

/**
 * An element's size, and again whenever it changes (its text, the font arriving). Null until it is
 * on the page. Never forces a layout: the browser tells.
 */
export function useSize(): [RefCallback<HTMLElement>, Size | null] {
  const [size, setSize] = useState<Size | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = element;
      if (width > 0) setSize({ width, height });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, size];
}
