import { describe, expect, it } from 'vitest';
import { cloudCorners, layerUnderNames } from './cloudLayerStyle';
import { DIRECTION_LAYERS } from './mapStyle';

describe('layerUnderNames', () => {
  const background = { id: 'background', type: 'background' } as const;
  const road = { id: 'road', type: 'line', source: 'openmaptiles' } as const;
  const roadName = { id: 'road-name', type: 'symbol', source: 'openmaptiles' } as const;
  const town = { id: 'town', type: 'symbol', source: 'openmaptiles' } as const;
  const bridge = { id: 'bridge', type: 'line', source: 'openmaptiles' } as const;
  const directions = { id: 'directions-casing', type: 'line', source: 'directions' } as const;

  it('is the first name after the last road', () => {
    expect(layerUnderNames([background, road, roadName, bridge, town, directions])).toBe('town');
  });

  it('is below the Moon’s lines on a map without names', () => {
    expect(DIRECTION_LAYERS[0]?.id).toBe(directions.id);
    expect(layerUnderNames([background, directions])).toBe(directions.id);
  });
});

describe('cloudCorners', () => {
  it('goes round from the north-west, past 180° without a jump', () => {
    const corners = cloudCorners({ x: 0.95, y: 0.5, step: 0.001, width: 100, height: 50 });
    const [northWest, northEast, southEast, southWest] = corners;
    expect(northWest).toEqual([162, 0]);
    expect(northEast[0]).toBeCloseTo(198, 9);
    expect(southEast[1]).toBeLessThan(0);
    expect(southWest).toEqual([162, southEast[1]]);
  });
});
