/**
 * What covers the map's edges (the pills, the Moon card, an open panel), so the map can pad its
 * camera and keep the observer in the part still visible. Pure: measured by useMapCover.
 */

export type CoverSide = 'top' | 'left' | 'bottom';

export interface MapCover {
  side: CoverSide;
  px: number;
}

export interface Padding {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/** The camera padding: per side, the largest cover, in whole pixels, never negative. */
export function paddingOf(covers: Readonly<Record<string, MapCover>>): Padding {
  const padding: Padding = { top: 0, left: 0, bottom: 0, right: 0 };
  for (const { side, px } of Object.values(covers)) {
    padding[side] = Math.max(padding[side], Math.round(px));
  }
  return padding;
}

/** How far an element (`rect`) reaches into the map's box (`frame`) from `side`; 0 if not. */
export function coverOf(
  rect: { top: number; right: number; bottom: number },
  side: CoverSide,
  frame: { top: number; left: number; bottom: number },
): number {
  const reach = {
    top: rect.bottom - frame.top,
    left: rect.right - frame.left,
    bottom: frame.bottom - rect.top,
  }[side];
  return Math.max(0, reach);
}
