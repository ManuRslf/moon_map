import { describe, expect, it } from 'vitest';
import { turnBetween } from './angles';
import { enuToHorizon, horizonToEnu } from './enu';

const close = (actual: readonly number[], expected: readonly number[]) => {
  actual.forEach((value, i) => {
    expect(value).toBeCloseTo(expected[i] ?? Number.NaN, 12);
  });
};

describe('horizonToEnu', () => {
  it('points north, east and up', () => {
    close(horizonToEnu({ azimuthDeg: 0, altitudeDeg: 0 }), [0, 1, 0]);
    close(horizonToEnu({ azimuthDeg: 90, altitudeDeg: 0 }), [1, 0, 0]);
    close(horizonToEnu({ azimuthDeg: 123, altitudeDeg: 90 }), [0, 0, 1]);
    close(horizonToEnu({ azimuthDeg: 180, altitudeDeg: -30 }), [0, -Math.cos(Math.PI / 6), -0.5]);
  });

  it('round-trips through enuToHorizon', () => {
    for (let i = 0; i < 20; i++) {
      const dir = { azimuthDeg: (i * 47.3) % 360, altitudeDeg: -80 + i * 8.1 };
      const back = enuToHorizon(horizonToEnu(dir));
      expect(Math.abs(turnBetween(back.azimuthDeg, dir.azimuthDeg))).toBeLessThan(1e-9);
      expect(back.altitudeDeg).toBeCloseTo(dir.altitudeDeg, 9);
    }
  });

  it('reads any length of vector', () => {
    expect(enuToHorizon([0, 0, 5]).altitudeDeg).toBeCloseTo(90, 12);
    expect(enuToHorizon([-3, 0, 0]).azimuthDeg).toBeCloseTo(270, 12);
  });
});
