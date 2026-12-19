import { describe, expect, it } from 'vitest';
import type { ViewingQuality } from '../astro/viewing';
import type { Clouds } from './types';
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
    expect(outlookOf(quality, sky)).toEqual({ outlook, because });
  });
});
