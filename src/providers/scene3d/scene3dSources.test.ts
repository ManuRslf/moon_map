import { describe, expect, it } from 'vitest';
import { scene3dSourcesFrom } from './scene3dSources';

describe('scene3dSourcesFrom', () => {
  it('uses the local test building when the build asks for it, even with a token', () => {
    expect(scene3dSourcesFrom({ VITE_SCENE3D: 'fixture', VITE_CESIUM_ION_TOKEN: 'abc' })).toEqual({
      kind: 'fixture',
      tilesetUrl: '/e2e-building/tileset.json',
    });
  });

  it('uses Cesium ion when there is a token', () => {
    expect(scene3dSourcesFrom({ VITE_CESIUM_ION_TOKEN: ' abc ' })).toEqual({
      kind: 'ion',
      token: 'abc',
    });
  });

  it('has no 3D view without a token or the test building', () => {
    expect(scene3dSourcesFrom({})).toBeNull();
    expect(scene3dSourcesFrom({ VITE_CESIUM_ION_TOKEN: '  ' })).toBeNull();
    expect(scene3dSourcesFrom({ VITE_SCENE3D: 'other' })).toBeNull();
  });
});
