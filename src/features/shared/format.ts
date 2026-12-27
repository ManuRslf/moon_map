import type { Units } from '../../app/store';
import type { MoonEventKind } from '../../core/astro/moonEvents';
import type { PhaseName } from '../../core/astro/phase';
import { normalizeAngle } from '../../core/geo/angles';
import { compassPoint } from '../../core/geo/compass';
import type { Clouds } from '../../core/weather/types';
import { kmToMiles, metresToFeet, MM_PER_IN } from './units';

const MINUS = '−';

function sign(value: number, rounded: string): string {
  if (Number(rounded) === 0) return '';
  return value < 0 ? MINUS : '+';
}

/** "123.4° SE" — azimuth with its 16-wind compass point. */
export function formatBearing(azimuthDeg: number): string {
  return `${formatDegrees(azimuthDeg)} ${compassPoint(azimuthDeg)}`;
}

const DIRECTION_WORDS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;

/** "south-east": the nearest of eight directions, in words, for sentences. */
export function directionWord(azimuthDeg: number): string {
  const index = Math.floor(normalizeAngle(azimuthDeg) / 45 + 0.5) % 8;
  /* v8 ignore next -- defensive only: index is always in [0, 7] by construction */
  return DIRECTION_WORDS[index] ?? 'north';
}

/** Upper limits of each height in words, degrees above the horizon. */
const HEIGHTS: readonly (readonly [belowDeg: number, words: string])[] = [
  [10, 'Just above the horizon'],
  [22.5, 'Low in the sky'],
  [37.5, 'A third of the way up'],
  [52.5, 'Halfway up'],
  [75, 'High in the sky'],
];

/** "A third of the way up": a height in the sky, for anyone who doesn't think in degrees. */
export function heightWords(altitudeDeg: number): string {
  if (altitudeDeg <= 0) return 'Below the horizon';
  return HEIGHTS.find(([belowDeg]) => altitudeDeg < belowDeg)?.[1] ?? 'Almost overhead';
}

/** "48.8566° N, 2.3522° E": four decimals, the link's precision. */
export function formatCoordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(4)}° ${latitude < 0 ? 'S' : 'N'}`;
  const lon = `${Math.abs(longitude).toFixed(4)}° ${longitude < 0 ? 'W' : 'E'}`;
  return `${lat}, ${lon}`;
}

export const EVENT_NAMES: Record<MoonEventKind, string> = {
  rise: 'Moonrise',
  transit: 'Highest (transit)',
  set: 'Moonset',
};

/** "128.6°" — azimuth-style angle normalised to [0, 360). */
export function formatDegrees(value: number, digits = 1): string {
  const rounded = Number(normalizeAngle(value).toFixed(digits)) % 360;
  return `${rounded.toFixed(digits)}°`;
}

/** "+60.6°" / "−3.2°" — signed altitude. */
export function formatAltitude(value: number, digits = 1): string {
  const magnitude = Math.abs(value).toFixed(digits);
  return `${sign(value, magnitude)}${magnitude}°`;
}

function sexagesimal(value: number): [number, number, number] {
  const totalSeconds = Math.round(Math.abs(value) * 3600);
  return [Math.floor(totalSeconds / 3600), Math.floor(totalSeconds / 60) % 60, totalSeconds % 60];
}

/** Zero-padded integer: pad(7) → "07", pad(2027, 4) → "2027". */
export const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** "6h 01m 23s". */
export function formatRa(hours: number): string {
  const [h, m, s] = sexagesimal(normalizeAngle(hours, 24));
  return `${h % 24}h ${pad(m)}m ${pad(s)}s`;
}

/** "+27° 02′ 53″". */
export function formatDec(deg: number): string {
  const [d, m, s] = sexagesimal(deg);
  const negative = deg < 0 && d + m + s > 0;
  return `${negative ? MINUS : '+'}${d}° ${pad(m)}′ ${pad(s)}″`;
}

const kmFormat = new Intl.NumberFormat('en-GB');
/** No-break space: a number never wraps away from its unit. */
const NBSP = '\u00a0';

/** Rounded to 100 km: astronomy-engine's lunar distance is within ~15 km of JPL Horizons. */
export function formatDistanceKm(km: number): string {
  return `${kmFormat.format(Math.round(km / 100) * 100)}${NBSP}km`;
}

/** Distance in the chosen units, rounded to 100 (km or mi). */
export function formatDistance(km: number, units: Units): string {
  if (units === 'metric') return formatDistanceKm(km);
  return `${kmFormat.format(Math.round(kmToMiles(km) / 100) * 100)}${NBSP}mi`;
}

/** "35 m" / "115 ft" / "−430 m" — an elevation in whole units of the chosen system. */
export function formatElevation(m: number, units: Units): string {
  const value = Math.round(units === 'metric' ? m : metresToFeet(m));
  return `${value < 0 ? MINUS : ''}${Math.abs(value)}${NBSP}${units === 'metric' ? 'm' : 'ft'}`;
}

/** "0.4 mm" / "0.02 in": rain and snow, as water. */
export function formatRain(mm: number, units: Units): string {
  return units === 'metric'
    ? `${mm.toFixed(1)}${NBSP}mm`
    : `${(mm / MM_PER_IN).toFixed(2)}${NBSP}in`;
}

/** "24 km" / "15 mi", with a decimal under 10. */
export function formatVisibility(m: number, units: Units): string {
  const value = units === 'metric' ? m / 1000 : kmToMiles(m / 1000);
  // 9.96 rounds to 10, which has no decimal.
  return `${value.toFixed(value < 9.95 ? 1 : 0)}${NBSP}${units === 'metric' ? 'km' : 'mi'}`;
}

/** "0.518°, 31.1′" — an apparent size in degrees and arcminutes. */
export function formatAngularSize(deg: number): string {
  return `${deg.toFixed(3)}°, ${(deg * 60).toFixed(1)}′`;
}

/** "45.3%" — a fraction as a percentage. */
export function formatPercent(fraction: number, digits = 1): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** "81% (39–100%)": the middle of the forecasts, and the range that holds 8 in 10 of them. */
export function formatClouds({ median, low10, high90 }: Clouds): string {
  return `${median.toFixed(0)}% (${low10.toFixed(0)}–${high90.toFixed(0)}%)`;
}

const clockFormats = new Map<string, Intl.DateTimeFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const shortDateFormats = new Map<string, Intl.DateTimeFormat>();
const weekdayDayFormats = new Map<string, Intl.DateTimeFormat>();
const dayMonthFormats = new Map<string, Intl.DateTimeFormat>();

function cachedFormat(
  cache: Map<string, Intl.DateTimeFormat>,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  let format = cache.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone });
    cache.set(timeZone, format);
  }
  return format;
}

/** "15:57" in `timeZone` (never the browser's zone). */
export function formatClock(instant: Date, timeZone: string): string {
  return cachedFormat(clockFormats, timeZone, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);
}

/** "Thursday 24 December 2026" in `timeZone`. */
export function formatLocalDate(instant: Date, timeZone: string): string {
  return cachedFormat(dateFormats, timeZone, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(instant)
    .replace(',', '');
}

/** "Tue 8 Dec 2026" in `timeZone`. */
export function formatShortDate(instant: Date, timeZone: string): string {
  return cachedFormat(shortDateFormats, timeZone, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
    .format(instant)
    .replace(',', '');
}

/** "Sun 27 Dec" in `timeZone`, with the year when it isn't the one of `now`. */
export function formatDay(instant: Date, timeZone: string, now: Date): string {
  const withYear = formatShortDate(instant, timeZone);
  const year = withYear.slice(withYear.lastIndexOf(' '));
  return formatShortDate(now, timeZone).endsWith(year)
    ? withYear.slice(0, withYear.length - year.length)
    : withYear;
}

/**
 * A moment in `timeZone`: weekday "Wed" apart from moment "23 Dec, 21:00", so that a
 * narrow screen can leave the weekday out.
 */
export function formatPillTime(
  instant: Date,
  timeZone: string,
): { weekday: string; moment: string } {
  const parts = cachedFormat(dayMonthFormats, timeZone, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return {
    weekday: part('weekday'),
    moment: `${part('day')} ${part('month')}, ${formatClock(instant, timeZone)}`,
  };
}

/** "Tue 8" in `timeZone`: a day on the week chart. */
export function formatWeekdayDay(instant: Date, timeZone: string): string {
  return cachedFormat(weekdayDayFormats, timeZone, { weekday: 'short', day: 'numeric' }).format(
    instant,
  );
}

/** "UTC+1", "UTC+5:30", "UTC−3", "UTC"; historical local mean time keeps its seconds. */
export function formatUtcOffset(minutes: number): string {
  const [h, m, s] = sexagesimal(minutes / 60);
  if (h + m + s === 0) return 'UTC';
  const hms = s ? `${h}:${pad(m)}:${pad(s)}` : m ? `${h}:${pad(m)}` : String(h);
  return `UTC${minutes < 0 ? MINUS : '+'}${hms}`;
}

const PHASE_LABELS: Record<PhaseName, string> = {
  new: 'New moon',
  'waxing-crescent': 'Waxing crescent',
  'first-quarter': 'First quarter',
  'waxing-gibbous': 'Waxing gibbous',
  full: 'Full moon',
  'waning-gibbous': 'Waning gibbous',
  'last-quarter': 'Last quarter',
  'waning-crescent': 'Waning crescent',
};

export function phaseLabel(name: PhaseName): string {
  return PHASE_LABELS[name];
}
