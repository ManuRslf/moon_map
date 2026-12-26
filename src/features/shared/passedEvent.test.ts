import { describe, expect, it } from 'vitest';
import { nextRiseAndSet } from '../../core/astro/moonEvents';
import { passedEvent } from './passedEvent';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const at = (iso: string) => nextRiseAndSet(PARIS, new Date(iso), { refraction: true });
const [first] = at('2026-12-23T12:00:00Z');
const firstMs = first?.time.getTime() ?? NaN;
const around = (minutes: number) => at(new Date(firstMs + minutes * 60_000).toISOString());

describe('passedEvent', () => {
  it('sees a rise or a set go by, forwards and backwards', () => {
    expect(passedEvent(around(-5), around(5))).toBe(true);
    expect(passedEvent(around(5), around(-5))).toBe(true);
  });

  it('sees nothing where nothing happens, the search’s last digits aside', () => {
    expect(passedEvent(around(-30), around(-5))).toBe(false);
    expect(passedEvent(around(5), around(30))).toBe(false);
  });

  it('says no when either has nothing ahead (a Moon that stays up for days)', () => {
    expect(passedEvent([], around(5))).toBe(false);
    expect(passedEvent(around(5), [])).toBe(false);
  });
});
