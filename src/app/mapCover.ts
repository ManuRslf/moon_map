/**
 * What covers the map's edges (the place's pill, the date and time, the More info card), so the map
 * can pad its camera and keep the observer in the part still visible. Pure: measured by useMapCover.
 */

export type CoverSide = 'top' | 'right' | 'bottom';

export interface MapCover {
  side: CoverSide;
  px: number;
  /** It only floats over the map: the credits and messages may stay beside or under it. */
  floating?: boolean;
}

export interface Padding {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

type Covers = Readonly<Record<string, MapCover>>;

const largest = (covers: readonly MapCover[]): Padding => {
  const padding: Padding = { top: 0, left: 0, bottom: 0, right: 0 };
  for (const { side, px } of covers) padding[side] = Math.max(padding[side], Math.round(px));
  return padding;
};

/** The camera padding: per side, the largest cover, in whole pixels, never negative. */
export const paddingOf = (covers: Covers): Padding => largest(Object.values(covers));

/** The same without what only floats: how far in the credits and messages have to stay. */
export const insetsOf = (covers: Covers): Padding =>
  largest(Object.values(covers).filter(({ floating }) => !floating));

/** How far an element (`rect`) reaches into the map's box (`frame`) from `side`; 0 if not. */
export function coverOf(
  rect: { top: number; left: number; bottom: number },
  side: CoverSide,
  frame: { top: number; right: number; bottom: number },
): number {
  const reach = {
    top: rect.bottom - frame.top,
    right: frame.right - rect.left,
    bottom: frame.bottom - rect.top,
  }[side];
  return Math.max(0, reach);
}
