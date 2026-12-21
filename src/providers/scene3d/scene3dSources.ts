/** Where the 3D view takes its ground and buildings from. */
export type Scene3dSources =
  { kind: 'ion'; token: string } | { kind: 'fixture'; tilesetUrl: typeof FIXTURE_TILESET_URL };

/** One test building the browser tests serve themselves: no request leaves the computer. */
export const FIXTURE_TILESET_URL = '/e2e-building/tileset.json';

/**
 * Picks the sources from the build's settings: the test building when `VITE_SCENE3D=fixture`,
 * else Cesium ion when there is a token, else none (no 3D view).
 */
export function scene3dSourcesFrom(env: {
  VITE_SCENE3D?: string;
  VITE_CESIUM_ION_TOKEN?: string;
}): Scene3dSources | null {
  if (env.VITE_SCENE3D === 'fixture') return { kind: 'fixture', tilesetUrl: FIXTURE_TILESET_URL };
  const token = env.VITE_CESIUM_ION_TOKEN?.trim();
  return token ? { kind: 'ion', token } : null;
}
