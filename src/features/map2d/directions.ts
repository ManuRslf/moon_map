import type { MoonEventKind } from '../../core/astro/moonEvents';
import { turnBetween } from '../../core/geo/angles';
import {
  EVENT_NAMES,
  formatBearing,
  formatClock,
  formatPillTime,
  formatShortDate,
} from '../shared/format';
import type { MoonSky } from '../shared/moonSkyAt';

export type DirectionKind = 'moon' | Exclude<MoonEventKind, 'transit'>;

/** A direction worth showing: where the Moon is now, or where it rises or sets next. */
export interface Direction {
  kind: DirectionKind;
  /**
   * Moon centre above the horizon at that moment. Drives the Moon line's solid/dashed style;
   * rise/set lines sit at ≈ 0° by definition and are styled by kind.
   */
  aboveHorizon: boolean;
  azimuthDeg: number;
  /** "Moon 123.4° SE", "Moonrise 17:14", "Moonset Thu 09:29" (local time of the place). */
  label: string;
}

/** "17:14", or "Thu 09:29" when that is not the local day of `now`. */
function clockFrom(now: Date, time: Date, timeZone: string): string {
  const day = formatShortDate(time, timeZone);
  const clock = formatClock(time, timeZone);
  if (day === formatShortDate(now, timeZone)) return clock;
  return `${formatPillTime(time, timeZone).weekday} ${clock}`;
}

/** The Moon's current direction, then its next rise and set, soonest first. */
export function directions(sky: MoonSky): Direction[] {
  const { azimuthDeg, altitudeDeg } = sky.position;
  const moon: Direction = {
    kind: 'moon',
    aboveHorizon: altitudeDeg > 0,
    azimuthDeg,
    label: `Moon ${formatBearing(azimuthDeg)}`,
  };
  const horizonCrossings = sky.next.flatMap((event): Direction[] =>
    event.kind === 'transit'
      ? []
      : [
          {
            kind: event.kind,
            aboveHorizon: event.altitudeDeg > 0,
            azimuthDeg: event.azimuthDeg,
            label: `${EVENT_NAMES[event.kind]} ${clockFrom(sky.instant, event.time, sky.timeZone)}`,
          },
        ],
  );
  return [moon, ...horizonCrossings];
}

/** Whether lines in these directions leave more room just south of the place than just north. */
export function southIsFreer(azimuthsDeg: number[]): boolean {
  const room = (side: number) =>
    Math.min(...azimuthsDeg.map((azimuth) => Math.abs(turnBetween(side, azimuth))));
  return room(180) > room(0);
}
