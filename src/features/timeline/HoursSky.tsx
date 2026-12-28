import { useId, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import { moonPosition } from '../../core/astro/moon';
import { SUNRISE_ALTITUDE_DEG, sunAltitude } from '../../core/astro/sun';
import { dayNumber, hourMarks } from '../../core/time/days';
import type { Observer } from '../../core/types';
import { formatClock, pad } from '../shared/format';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';
import { altitudeY, createAltitudes } from './altitudes';
import { HOUR_MS, HOUR_PX, sunsetOn } from './timeTapes';
import styles from './TimeTapes.module.css';

/** The horizon in the drawing, px from the top of the tape, and the drawing's own height. */
const HORIZON_Y = 108;
const HEIGHT = 132;
/** The curves are drawn through points so far apart, px. */
const POINT_PX = 6;
/** The daylight warms up for so long before the sunset, px. */
const WARM_PX = 3.5 * HOUR_PX;
/** The hours are worked out in blocks this long, and this much further on both sides, hours. */
const BLOCK_HOURS = 12;
const BLOCK_MARGIN = 9;

const px = (x: number) => `${x.toFixed(1)}px`;
const mix = (a: number, b: number, part: number) => a + (b - a) * part;

const marksIn = memoizeLast((from: number, to: number, timeZone: string) =>
  hourMarks(new Date(from * HOUR_MS), new Date(to * HOUR_MS), timeZone),
);
const sunOf = memoizeLast((observer: Observer) =>
  createAltitudes((ms) => sunAltitude(observer, new Date(ms)) - SUNRISE_ALTITUDE_DEG),
);
const moonOf = memoizeLast((observer: Observer, refraction: boolean) =>
  createAltitudes((ms) => moonPosition(observer, new Date(ms), { refraction }).altitudeDeg),
);

interface Props {
  /** Under the mark: hours since 1970, and the day, which is between two while the days turn. */
  at: number;
  day: number;
  /** The time a day would get. */
  timeOn: (day: number) => Date;
  width: number;
}

/**
 * The hours with the sky over them: the paths of the Sun and the Moon, up over the horizon and down
 * under it, and the sunset in orange. While the days turn, the sky passes smoothly from that of one
 * day to that of the next.
 */
export function HoursSky({ at, day, timeOn, width }: Props): ReactNode {
  const observer = useAppStore((s) => s.observer);
  const refraction = useAppStore((s) => s.refraction);
  const { instant, timeZone, position, illumination } = useMoonSky();
  const id = useId();
  const middle = width / 2;

  // The two days it is between, each by the moment it has under the mark.
  const shownMs = at * HOUR_MS;
  const today = dayNumber(instant, timeZone);
  const first = Math.floor(day);
  const part = day - first;
  const under = (which: number) =>
    which === today ? shownMs : shownMs + timeOn(which).getTime() - instant.getTime();
  const a = under(first);
  const b = part > 0 ? under(first + 1) : a;
  const between = (value: (middleMs: number) => number) =>
    part > 0 ? mix(value(a), value(b), part) : value(a);

  const sun = sunOf(observer);
  const moon = moonOf(observer, refraction);
  const curve = (altitude: (ms: number) => number) => {
    let d = '';
    for (let x = 0; x <= width + POINT_PX; x += POINT_PX) {
      const after = ((x - middle) / HOUR_PX) * HOUR_MS;
      const y = HORIZON_Y + altitudeY(between((ms) => altitude(ms + after)));
      d += `${d ? 'L' : 'M'}${String(x)} ${y.toFixed(1)}`;
    }
    return d;
  };
  const sunPath = curve(sun);
  const moonPath = curve(moon);

  const place = (which: number, underMs: number) => {
    const sunset = sunsetOn(which);
    return sunset && middle + ((sunset.getTime() - underMs) / HOUR_MS) * HOUR_PX;
  };
  const sunsets = [-1, 0, 1].flatMap((by) => {
    const [one, next] = [place(first + by, a), part > 0 ? place(first + by + 1, b) : null];
    const x = one !== null && next !== null ? mix(one, next, part) : part < 0.5 ? one : next;
    const sunset = sunsetOn(first + by + (part < 0.5 ? 0 : 1));
    return x !== null && sunset && x > -WARM_PX && x < width + WARM_PX ? [{ by, x, sunset }] : [];
  });
  const warm = sunsets.find(({ x }) => x > 0) ?? sunsets.at(-1);
  const warmX = warm?.x ?? 2 * width + WARM_PX;

  const block = Math.floor(at / BLOCK_HOURS) * BLOCK_HOURS;
  const marks = marksIn(block - BLOCK_MARGIN, block + BLOCK_HOURS + BLOCK_MARGIN, timeZone);
  return (
    <>
      {marks.map(({ ms, hour }) => {
        const x = middle + (ms / HOUR_MS - at) * HOUR_PX;
        return hour % 2 === 0 && x > -HOUR_PX && x < width + HOUR_PX ? (
          <span key={ms} className={styles.cell} style={{ transform: `translateX(${px(x)})` }}>
            {pad(hour)}
          </span>
        ) : null;
      })}
      <svg className={styles.sky} width={width} height={HEIGHT} aria-hidden="true">
        <defs>
          <clipPath id={`${id}up`}>
            <rect width={width} height={HORIZON_Y} />
          </clipPath>
          <clipPath id={`${id}down`}>
            <rect y={HORIZON_Y} width={width} height={HEIGHT} />
          </clipPath>
          <linearGradient
            id={`${id}light`}
            gradientUnits="userSpaceOnUse"
            x1={(warmX - WARM_PX).toFixed(1)}
            x2={(warmX + 1).toFixed(1)}
          >
            <stop className={styles.pale} />
            <stop className={styles.warm} offset="0.99" />
            <stop className={styles.pale} offset="1" />
          </linearGradient>
          <radialGradient id={`${id}halo`}>
            <stop className={styles.warm} />
            <stop className={styles.gone} offset="1" />
          </radialGradient>
        </defs>
        <g clipPath={`url(#${id}up)`}>
          <path
            d={`${sunPath}V${String(HORIZON_Y)}H0Z`}
            fill={`url(#${id}light)`}
            data-testid="daylight"
          />
          <path className={styles.sunUp} d={sunPath} />
          <path className={styles.moonUp} d={moonPath} />
        </g>
        <g clipPath={`url(#${id}down)`}>
          <path className={styles.sunDown} d={sunPath} />
          <path
            className={styles.moonDown}
            d={moonPath}
            strokeDashoffset={((at * HOUR_PX) % 6).toFixed(1)}
          />
        </g>
        <path className={styles.horizon} d={`M0 ${String(HORIZON_Y)}H${String(width)}`} />
        <path className={styles.mark} d={`M${middle.toFixed(1)} 58V130`} />
        {sunsets.map(({ by, x, sunset }) => (
          <g key={by} transform={`translate(${x.toFixed(1)} ${String(HORIZON_Y)})`}>
            <circle className={styles.halo} r={20} fill={`url(#${id}halo)`} />
            <circle className={styles.sunset} r={5.5} />
            {/* Under the mark the words say it. */}
            <text className={styles.sunsetTime} y={22} data-near={Math.abs(x - middle) < 26}>
              {formatClock(sunset, timeZone)}
            </text>
          </g>
        ))}
      </svg>
      <span
        className={styles.moonNow}
        data-down={position.altitudeDeg <= 0}
        style={{
          transform: `translate(${px(middle)}, ${px(HORIZON_Y + altitudeY(between(moon)))})`,
        }}
      >
        <PhaseDisk
          illuminatedFraction={illumination.illuminatedFraction}
          waxing={illumination.waxing}
          southernHemisphere={observer.latitude < 0}
          label=""
        />
      </span>
    </>
  );
}
