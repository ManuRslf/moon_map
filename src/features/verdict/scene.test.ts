import { describe, expect, it } from 'vitest';
import type { ViewingQuality } from '../../core/astro/viewing';
import type { Layers } from '../../core/weather/types';
import { outlookOf } from '../../core/weather/verdict';
import { sceneOf } from './scene';

const GREAT: ViewingQuality = { quality: 'great', sky: 'night' };
const DAY: ViewingQuality = { quality: 'good', sky: 'day' };
const PLAIN: Layers = { low: 90, mid: 90, high: 0, rainMm: 0, visibilityM: 24_000, code: 3 };

/** The picture for a great Moon 40° up, unless told otherwise. */
function scene({
  quality = GREAT,
  chance = 1,
  layers = PLAIN,
  altitudeDeg = 40,
}: {
  quality?: ViewingQuality;
  chance?: number | null;
  layers?: Layers | null;
  altitudeDeg?: number;
}) {
  const clouds = chance === null ? null : { clearChance: chance, median: 0, low10: 0, high90: 0 };
  const verdict = outlookOf(quality, clouds, layers);
  return sceneOf({ quality, verdict, layers, moonAltitudeDeg: altitudeDeg });
}

describe('sceneOf', () => {
  it('shows the Moon in a clear sky, and near the horizon when it is under 15° up', () => {
    expect(scene({})).toBe('clear');
    expect(scene({ altitudeDeg: 15 })).toBe('clear');
    expect(scene({ altitudeDeg: 14.9 })).toBe('horizon');
    expect(scene({ quality: DAY })).toBe('clear');
    expect(scene({ quality: DAY, altitudeDeg: 8 })).toBe('horizon');
  });

  it('shows what may hide it', () => {
    const veil = { ...PLAIN, low: 0, mid: 0, high: 80 };
    expect(scene({ chance: 0.45 })).toBe('some-clouds');
    expect(scene({ chance: 0.45, layers: veil })).toBe('thin-clouds');
    expect(scene({ layers: { ...PLAIN, code: 45 } })).toBe('fog');
    expect(scene({ chance: 0, layers: { ...PLAIN, code: 45 } })).toBe('fog');
    expect(scene({ chance: null })).toBe('unknown');
    expect(scene({ chance: null, altitudeDeg: 8 })).toBe('unknown');
  });

  it('shows what falls from a covered sky, and only from a covered one', () => {
    expect(scene({ chance: 0.1 })).toBe('covered');
    expect(scene({ chance: 0.1, layers: null })).toBe('covered');
    for (const [code, name] of [
      [61, 'rain'],
      [73, 'snow'],
      [95, 'storm'],
    ] as const) {
      expect(scene({ chance: 0.1, layers: { ...PLAIN, code } })).toBe(name);
      expect(scene({ chance: 0.45, layers: { ...PLAIN, code } })).toBe('some-clouds');
      expect(scene({ chance: 0.9, layers: { ...PLAIN, code } })).toBe('clear');
    }
  });

  it('shows why the Moon itself can’t be seen, whatever the weather', () => {
    for (const [reason, name] of [
      ['below', 'not-up'],
      ['low', 'too-low'],
      ['thin', 'too-thin'],
    ] as const) {
      expect(scene({ quality: { quality: 'poor', reason }, chance: 0 })).toBe(name);
      expect(scene({ quality: { quality: 'poor', reason }, chance: null })).toBe(name);
    }
  });
});
