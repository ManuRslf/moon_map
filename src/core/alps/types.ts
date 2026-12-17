/** A named summit of the Alps (OpenStreetMap `natural=peak`). */
export interface Summit {
  /** Unique within the shipped summits file (its position there). */
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  /** Height above sea level, metres. */
  heightM: number;
}

/** A summit within sight range of the observer: where it appears, terrain aside. */
export interface PlacedSummit extends Summit {
  /** Along the ground from the observer, metres. */
  distanceM: number;
  /** Degrees from true north, clockwise, [0, 360). */
  azimuthDeg: number;
  /** Apparent angle above the horizontal (curvature and, if on, refraction), degrees. */
  altitudeDeg: number;
}

/** A placed summit the terrain doesn't hide. */
export interface SeenSummit extends PlacedSummit {
  /** Borderline: the terrain data can't tell whether a ridge hides it ("may be hidden"). */
  visibility: 'visible' | 'borderline';
}

/** The Moon's closest pass by a summit during a span of time. */
export interface Approach {
  time: Date;
  /** Angle on the sky between the Moon's centre and the summit, degrees. */
  separationDeg: number;
}

/** A seen summit with the day's closest pass and its heat (0–1). */
export interface DaySummit extends SeenSummit {
  approach: Approach;
  weight: number;
}
