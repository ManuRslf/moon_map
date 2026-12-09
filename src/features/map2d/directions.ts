import type { MoonEventKind } from '../../core/astro/moonEvents';
import { EVENT_NAMES, formatBearing, formatClock } from '../shared/format';
import type { MoonSky } from '../shared/moonSkyAt';

export type DirectionKind = 'moon' | Exclude<MoonEventKind, 'transit'>;

/** A direction worth showing: where the Moon is now, or where it rises / sets that day. */
export interface Direction {
  kind: DirectionKind;
  /**
   * Moon centre above the horizon at that moment. Drives the Moon line's solid/dashed style;
   * rise/set lines sit at ≈ 0° by definition and are styled by kind.
   */
  aboveHorizon: boolean;
  azimuthDeg: number;
  /** "Moon 123.4° SE", "Moonrise 10:08" (local time of the place). */
  label: string;
}

/** The Moon's current direction, then every rise and set of the local day in time order. */
export function directions(sky: MoonSky): Direction[] {
  const { azimuthDeg, altitudeDeg } = sky.position;
  const moon: Direction = {
    kind: 'moon',
    aboveHorizon: altitudeDeg > 0,
    azimuthDeg,
    label: `Moon ${formatBearing(azimuthDeg)}`,
  };
  const horizonCrossings = sky.day.events.flatMap((event): Direction[] =>
    event.kind === 'transit'
      ? []
      : [
          {
            kind: event.kind,
            aboveHorizon: event.altitudeDeg > 0,
            azimuthDeg: event.azimuthDeg,
            label: `${EVENT_NAMES[event.kind]} ${formatClock(event.time, sky.timeZone)}`,
          },
        ],
  );
  return [moon, ...horizonCrossings];
}
