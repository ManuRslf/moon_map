import { describe, expect, it } from 'vitest';
import {
  directionWord,
  heightWords,
  formatClouds,
  formatAltitude,
  formatAngularSize,
  formatClock,
  formatCoordinates,
  formatDec,
  formatDegrees,
  formatDistance,
  formatDistanceKm,
  formatElevation,
  formatDay,
  formatPillTime,
  formatLocalDate,
  formatPercent,
  formatRa,
  formatRain,
  formatShortDate,
  formatUtcOffset,
  formatVisibility,
  formatWeekdayDay,
  phaseLabel,
} from './format';

describe('format', () => {
  it('formats distances and elevations in the chosen units', () => {
    expect(formatDistance(384_412, 'metric')).toBe('384,400\u00a0km');
    expect(formatDistance(384_412, 'imperial')).toBe('238,900\u00a0mi');
    expect(formatElevation(35, 'metric')).toBe('35\u00a0m');
    expect(formatElevation(35, 'imperial')).toBe('115\u00a0ft');
    expect(formatElevation(-0.4, 'metric')).toBe('0\u00a0m');
    expect(formatElevation(-430, 'metric')).toBe('−430\u00a0m');
  });

  it('formats an apparent size in degrees and arcminutes', () => {
    expect(formatAngularSize(0.51794)).toBe('0.518°, 31.1′');
  });

  it('formats angles', () => {
    expect(formatDegrees(128.551)).toBe('128.6°');
    expect(formatDegrees(359.96)).toBe('0.0°');
    expect(formatAltitude(60.596)).toBe('+60.6°');
    expect(formatAltitude(-3.21)).toBe('−3.2°');
    expect(formatAltitude(-0.01)).toBe('0.0°');
  });

  it('formats right ascension and declination', () => {
    expect(formatRa(6.023174)).toBe('6h 01m 23s');
    expect(formatRa(23.99999)).toBe('0h 00m 00s');
    expect(formatDec(27.048103)).toBe('+27° 02′ 53″');
    expect(formatDec(-5.5)).toBe('−5° 30′ 00″');
    // Rounds to zero: no minus sign (as formatAltitude).
    expect(formatDec(-0.0001)).toBe('+0° 00′ 00″');
  });

  it('rounds distance to 100 km (model accuracy is tens of km)', () => {
    expect(formatDistanceKm(351_280.9)).toBe('351,300\u00a0km');
    expect(formatDistanceKm(398_739.8)).toBe('398,700\u00a0km');
  });

  it('formats percentages', () => {
    expect(formatPercent(0.998773)).toBe('99.9%');
    expect(formatPercent(0.0004)).toBe('0.0%');
    expect(formatPercent(0.998773, 0)).toBe('100%');
  });

  it('formats clock times in the given zone, not the machine zone', () => {
    const t = new Date('2026-12-23T14:57:00Z');
    expect(formatClock(t, 'Europe/Paris')).toBe('15:57');
    expect(formatClock(t, 'Asia/Tokyo')).toBe('23:57');
    expect(formatClock(t, 'America/New_York')).toBe('09:57');
  });

  it('formats a local date in the given zone', () => {
    expect(formatLocalDate(new Date('2026-12-23T23:30:00Z'), 'Asia/Tokyo')).toBe(
      'Thursday 24 December 2026',
    );
  });

  it('formats short dates and chart day labels in the given zone', () => {
    const t = new Date('2026-12-08T12:00:00Z'); // Wednesday 01:00 in Auckland
    expect(formatShortDate(t, 'Europe/Paris')).toBe('Tue 8 Dec 2026');
    expect(formatShortDate(t, 'Pacific/Auckland')).toBe('Wed 9 Dec 2026');
    expect(formatWeekdayDay(t, 'Europe/Paris')).toBe('Tue 8');
    expect(formatWeekdayDay(t, 'Pacific/Auckland')).toBe('Wed 9');
  });

  it('formats UTC offsets', () => {
    expect(formatUtcOffset(60)).toBe('UTC+1');
    expect(formatUtcOffset(330)).toBe('UTC+5:30');
    expect(formatUtcOffset(-180)).toBe('UTC−3');
    expect(formatUtcOffset(0)).toBe('UTC');
    // Historical local mean time has seconds (Paris 1900: +0:09:21).
    expect(formatUtcOffset(9 + 21 / 60)).toBe('UTC+0:09:21');
    expect(formatUtcOffset(-(4 * 60 + 56 + 2 / 60))).toBe('UTC−4:56:02');
  });

  it('labels phases in sentence case', () => {
    expect(phaseLabel('waxing-gibbous')).toBe('Waxing gibbous');
    expect(phaseLabel('new')).toBe('New moon');
    expect(phaseLabel('full')).toBe('Full moon');
    expect(phaseLabel('first-quarter')).toBe('First quarter');
  });
});

describe('formatCoordinates', () => {
  it('uses hemisphere letters and four decimals', () => {
    expect(formatCoordinates(48.8566, 2.3522)).toBe('48.8566° N, 2.3522° E');
    expect(formatCoordinates(-33.8688, -151.2093)).toBe('33.8688° S, 151.2093° W');
    expect(formatCoordinates(0, 0)).toBe('0.0000° N, 0.0000° E');
  });
});

describe('heightWords', () => {
  it('says how high in plain words', () => {
    expect(heightWords(3)).toBe('Just above the horizon');
    expect(heightWords(17)).toBe('Low in the sky');
    expect(heightWords(32.6)).toBe('A third of the way up');
    expect(heightWords(45)).toBe('Halfway up');
    expect(heightWords(60.6)).toBe('High in the sky');
    expect(heightWords(82)).toBe('Almost overhead');
  });

  it('is below the horizon from 0° down, like the rest of the card', () => {
    expect(heightWords(0)).toBe('Below the horizon');
    expect(heightWords(-14.9)).toBe('Below the horizon');
    expect(heightWords(0.1)).toBe('Just above the horizon');
  });
});

describe('directionWord', () => {
  it('names the nearest of eight directions', () => {
    expect(directionWord(0)).toBe('north');
    expect(directionWord(97.2)).toBe('east');
    expect(directionWord(135)).toBe('south-east');
    expect(directionWord(337.6)).toBe('north');
    expect(directionWord(-45)).toBe('north-west');
  });
});

describe('formatDay', () => {
  const now = new Date('2026-12-27T12:00:00Z');

  it('is the day in the place, without the year while it is this one', () => {
    expect(formatDay(new Date('2026-12-27T23:30:00Z'), 'Europe/Paris', now)).toBe('Mon 28 Dec');
  });

  it('names another year', () => {
    expect(formatDay(new Date('2027-01-03T12:00:00Z'), 'UTC', now)).toBe('Sun 3 Jan 2027');
    expect(formatDay(new Date('2025-12-31T23:30:00Z'), 'UTC', now)).toBe('Wed 31 Dec 2025');
  });

  it('goes by the year in the place', () => {
    const newYear = new Date('2026-12-31T23:30:00Z');
    expect(formatDay(newYear, 'Europe/Paris', now)).toBe('Fri 1 Jan 2027');
  });
});

describe('formatPillTime', () => {
  it('gives the weekday apart from the day, month and clock, in the place’s zone', () => {
    const instant = new Date('2026-12-23T20:00:00Z');
    expect(formatPillTime(instant, 'Europe/Paris')).toEqual({
      weekday: 'Wed',
      moment: '23 Dec, 21:00',
    });
    // Already the next morning in Auckland.
    expect(formatPillTime(instant, 'Pacific/Auckland')).toEqual({
      weekday: 'Thu',
      moment: '24 Dec, 09:00',
    });
  });
});

describe('formatRain', () => {
  it('gives tenths of a millimetre, or hundredths of an inch', () => {
    expect(formatRain(0, 'metric')).toBe('0.0\u00a0mm');
    expect(formatRain(0.44, 'metric')).toBe('0.4\u00a0mm');
    expect(formatRain(12.7, 'imperial')).toBe('0.50\u00a0in');
  });
});

describe('formatVisibility', () => {
  it('keeps a decimal only under 10', () => {
    expect(formatVisibility(24_140, 'metric')).toBe('24\u00a0km');
    expect(formatVisibility(1_240, 'metric')).toBe('1.2\u00a0km');
    expect(formatVisibility(9_960, 'metric')).toBe('10\u00a0km');
    expect(formatVisibility(24_140, 'imperial')).toBe('15\u00a0mi');
  });
});

it('formatClouds gives the middle and the range', () => {
  expect(formatClouds({ clearChance: 0.1, median: 81.4, low10: 39, high90: 100 })).toBe(
    '81% (39–100%)',
  );
});
