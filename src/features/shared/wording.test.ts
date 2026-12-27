import { describe, expect, it } from 'vitest';
import { wording } from './wording';

describe('wording', () => {
  it('is the same while only the numbers change', () => {
    expect(wording('72% chance of clear sky')).toBe(wording('5% chance of clear sky'));
    expect(wording('100% chance of clear sky')).toBe(wording('0% chance of clear sky'));
  });

  it('tells words apart', () => {
    expect(wording('Low in the sky')).not.toBe(wording('High in the sky'));
    expect(wording('Fri 15 Jan, 22:50')).not.toBe(wording('Sat 16 Jan, 23:40'));
  });

  it('is empty for nothing', () => {
    expect(wording(null)).toBe('');
  });
});
