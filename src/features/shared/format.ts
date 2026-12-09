import type { MoonEventKind } from '../../core/astro/moonEvents';
import type { PhaseName } from '../../core/astro/phase';
import { normalizeAngle } from '../../core/geo/angles';
import { compassPoint } from '../../core/geo/compass';

const MINUS = '−';

function sign(value: number, rounded: string): string {
  if (Number(rounded) === 0) return '';
  return value < 0 ? MINUS : '+';
}

/** "123.4° SE" — azimuth with its 16-wind compass point. */
export function formatBearing(azimuthDeg: number): string {
  return `${formatDegrees(azimuthDeg)} ${compassPoint(azimuthDeg)}`;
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

/** Rounded to 100 km: astronomy-engine's lunar distance is within ~15 km of JPL Horizons. */
export function formatDistanceKm(km: number): string {
  return `${kmFormat.format(Math.round(km / 100) * 100)} km`;
}

export function formatPercent(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`;
}

const clockFormats = new Map<string, Intl.DateTimeFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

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
