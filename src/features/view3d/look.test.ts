import { describe, expect, it } from 'vitest';
import { dragLook, initialLook, keyLook, zoomLook, type Look } from './look';

const level: Look = { headingDeg: 120, pitchDeg: 0, fovDeg: 60 };

describe('initialLook', () => {
  it('faces the Moon, level with the horizon when the Moon is below it', () => {
    expect(initialLook({ azimuthDeg: 250, altitudeDeg: -20 })).toEqual({
      headingDeg: 250,
      pitchDeg: 0,
      fovDeg: 60,
    });
  });

  it('looks up at a Moon above the horizon, never straight up', () => {
    expect(initialLook({ azimuthDeg: 10, altitudeDeg: 50 }).pitchDeg).toBe(50);
    expect(initialLook({ azimuthDeg: 10, altitudeDeg: 89 }).pitchDeg).toBe(85);
  });
});

describe('dragLook', () => {
  it('turns by the field of view for a drag across the long side of the view', () => {
    // Dragging the scene up shows what is below it: the view tips down.
    expect(dragLook(level, 0, -800, 800).pitchDeg).toBeCloseTo(-60, 9);
    expect(dragLook(level, 0, 400, 800).pitchDeg).toBeCloseTo(30, 9);
    // Dragging the scene right brings what was on the left into view.
    expect(dragLook(level, 400, 0, 800).headingDeg).toBeCloseTo(90, 9);
  });

  it('stops tipping at 85° up or down', () => {
    expect(dragLook(level, 0, -2000, 800).pitchDeg).toBe(-85);
    expect(dragLook(level, 0, 2000, 800).pitchDeg).toBe(85);
  });

  it('wraps the heading through north', () => {
    const north: Look = { ...level, headingDeg: 359 };
    expect(dragLook(north, -(2 / 60) * 800, 0, 800).headingDeg).toBeCloseTo(1, 9);
    expect(dragLook({ ...level, headingDeg: 1 }, (2 / 60) * 800, 0, 800).headingDeg).toBeCloseTo(
      359,
      9,
    );
  });

  it('keeps the field of view', () => {
    expect(dragLook(level, 30, 40, 800).fovDeg).toBe(60);
  });
});

describe('zoomLook', () => {
  it('narrows the view when zooming in and widens it when zooming out', () => {
    expect(zoomLook(level, 2).fovDeg).toBe(30);
    expect(zoomLook(level, 0.8).fovDeg).toBe(75);
  });

  it('keeps the field of view between 20° and 90°', () => {
    expect(zoomLook(level, 10).fovDeg).toBe(20);
    expect(zoomLook(level, 0.1).fovDeg).toBe(90);
  });
});

describe('keyLook', () => {
  it('turns 5° with the arrow keys', () => {
    expect(keyLook(level, 'ArrowLeft')?.headingDeg).toBe(115);
    expect(keyLook(level, 'ArrowRight')?.headingDeg).toBe(125);
    expect(keyLook(level, 'ArrowUp')?.pitchDeg).toBe(5);
    expect(keyLook(level, 'ArrowDown')?.pitchDeg).toBe(-5);
    expect(keyLook({ ...level, headingDeg: 2 }, 'ArrowLeft')?.headingDeg).toBe(357);
    expect(keyLook({ ...level, pitchDeg: 84 }, 'ArrowUp')?.pitchDeg).toBe(85);
  });

  it('zooms with + and −, and ignores other keys', () => {
    expect(keyLook(level, '+')?.fovDeg).toBeLessThan(60);
    expect(keyLook(level, '=')?.fovDeg).toBeLessThan(60);
    expect(keyLook(level, '-')?.fovDeg).toBeGreaterThan(60);
    expect(keyLook(level, 'a')).toBeNull();
    expect(keyLook(level, 'Enter')).toBeNull();
  });
});
