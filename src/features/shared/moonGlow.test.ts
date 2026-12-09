import { describe, expect, it } from 'vitest';
import { moonGlowStrength } from './moonGlow';

describe('moonGlowStrength', () => {
  it('is off below the horizon and for a thin Moon', () => {
    expect(moonGlowStrength(-1, 1)).toBe(0);
    expect(moonGlowStrength(0, 1)).toBe(0);
    expect(moonGlowStrength(40, 0.19)).toBe(0);
  });

  it('scales with the lit fraction once clear of the horizon', () => {
    expect(moonGlowStrength(40, 1)).toBe(1);
    expect(moonGlowStrength(40, 0.5)).toBe(0.5);
  });

  it('fades in over the first 5° of altitude', () => {
    expect(moonGlowStrength(2.5, 1)).toBeCloseTo(0.5);
    expect(moonGlowStrength(5, 0.8)).toBeCloseTo(0.8);
  });
});
