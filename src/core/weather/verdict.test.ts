import { describe, expect, it } from 'vitest';
import type { ViewingQuality } from '../astro/viewing';
import type { Clouds, Layers } from './types';
import { outlookOf } from './verdict';

const clouds = (clearChance: number): Clouds => ({
  clearChance,
  median: 50,
  low10: 0,
  high90: 100,
});
const GREAT: ViewingQuality = { quality: 'great', sky: 'night' };
const GOOD: ViewingQuality = { quality: 'good', sky: 'twilight' };
const DAY: ViewingQuality = { quality: 'good', sky: 'day' };
const POOR: ViewingQuality = { quality: 'poor', reason: 'low' };
const PLAIN: Layers = { low: 40, mid: 40, high: 40, rainMm: 0, visibilityM: 24_000, code: 2 };
const FOG: Layers = { ...PLAIN, visibilityM: 300, code: 45 };
const VEIL: Layers = { ...PLAIN, low: 0, mid: 5, high: 90 };

describe('outlookOf', () => {
  it.each([
    ['a great Moon, 60% clear', GREAT, clouds(0.6), 'up', null],
    ['a good Moon, surely clear', GOOD, clouds(1), 'up', null],
    ['a great Moon, 59% clear', GREAT, clouds(0.59), 'side', 'clouds'],
    ['a great Moon, 30% clear', GREAT, clouds(0.3), 'side', 'clouds'],
    ['a great Moon, 29% clear', GREAT, clouds(0.29), 'down', 'clouds'],
    ['a poor Moon, surely clear', POOR, clouds(1), 'down', 'moon'],
    ['a poor Moon, no forecast', POOR, null, 'down', 'moon'],
    ['daylight, surely clear', DAY, clouds(1), 'side', 'daylight'],
    ['daylight, 29% clear', DAY, clouds(0.29), 'down', 'clouds'],
    ['a great Moon, no forecast', GREAT, null, 'side', 'unknown'],
  ] as const)('%s', (_, quality, sky, outlook, because) => {
    expect(outlookOf(quality, sky, PLAIN)).toEqual({ outlook, because });
  });

  it.each([
    ['fog under a clear sky', GREAT, clouds(1), FOG, 'side', 'fog'],
    ['fog, 30% clear', GREAT, clouds(0.3), FOG, 'side', 'fog'],
    ['fog, 29% clear', GREAT, clouds(0.29), FOG, 'down', 'fog'],
    ['fog in daylight', DAY, clouds(1), FOG, 'side', 'fog'],
    ['fog, a poor Moon', POOR, clouds(1), FOG, 'down', 'moon'],
    ['thin clouds, 59% clear', GREAT, clouds(0.59), VEIL, 'side', 'thin clouds'],
    ['thin clouds, never clear', GREAT, clouds(0), VEIL, 'side', 'thin clouds'],
    ['thin clouds, 60% clear', GREAT, clouds(0.6), VEIL, 'up', null],
    ['thin clouds in daylight, 60% clear', DAY, clouds(0.6), VEIL, 'side', 'daylight'],
    ['layers without a chance of clear sky', GREAT, null, FOG, 'side', 'unknown'],
    ['no layers, 29% clear', GREAT, clouds(0.29), null, 'down', 'clouds'],
    ['no layers, surely clear', GREAT, clouds(1), null, 'up', null],
  ] as const)('%s', (_, quality, sky, layers, outlook, because) => {
    expect(outlookOf(quality, sky, layers)).toEqual({ outlook, because });
  });
});
