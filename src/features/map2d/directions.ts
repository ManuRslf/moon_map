import type { MoonEventKind } from '../../core/astro/moonEvents';
import { turnBetween } from '../../core/geo/angles';
import {
  EVENT_NAMES,
  formatBearing,
  formatClock,
  formatPillTime,
  formatShortDate,
} from '../shared/format';
import { memoizeLast } from '../shared/memoizeLast';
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

/**
 * Whether the Moon is up: from the moonrise to the moonset the map names, so from the moment its
 * upper edge shows, a few minutes before its middle does.
 */
function isUp({ next, position }: MoonSky): boolean {
  const turn = next.find(({ kind }) => kind !== 'transit');
  return turn ? turn.kind === 'set' : position.altitudeDeg > 0;
}

/** The Moon's direction now. */
export function moonDirection(sky: MoonSky): Direction {
  const { azimuthDeg } = sky.position;
  return {
    kind: 'moon',
    aboveHorizon: isUp(sky),
    azimuthDeg,
    label: `Moon ${formatBearing(azimuthDeg)}`,
  };
}

/**
 * Where the Moon rises and sets next, soonest first. The same answer until one has passed or the
 * local day turns, so scrubbing time rarely draws these again.
 */
const eventsFrom = memoizeLast(
  (next: MoonSky['next'], today: string, timeZone: string): readonly Direction[] =>
    next.flatMap((event): Direction[] => {
      if (event.kind === 'transit') return [];
      const clock = formatClock(event.time, timeZone);
      const when =
        formatShortDate(event.time, timeZone) === today
          ? clock
          : `${formatPillTime(event.time, timeZone).weekday} ${clock}`;
      return [
        {
          kind: event.kind,
          aboveHorizon: event.altitudeDeg > 0,
          azimuthDeg: event.azimuthDeg,
          label: `${EVENT_NAMES[event.kind]} ${when}`,
        },
      ];
    }),
);

export const eventDirections = ({ next, instant, timeZone }: MoonSky): readonly Direction[] =>
  eventsFrom(next, formatShortDate(instant, timeZone), timeZone);

/** The Moon's current direction, then its next rise and set, soonest first. */
export const directions = (sky: MoonSky): Direction[] => [
  moonDirection(sky),
  ...eventDirections(sky),
];

/**
 * Whether lines in these directions leave more room just south of the place than just north: below it
 * and above, for directions on the screen.
 */
export function southIsFreer(azimuthsDeg: number[]): boolean {
  const room = (side: number) =>
    Math.min(...azimuthsDeg.map((azimuth) => Math.abs(turnBetween(side, azimuth))));
  return room(180) > room(0);
}
