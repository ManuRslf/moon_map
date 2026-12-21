interface ImportMetaEnv {
  /** `fixture`: the 3D view shows the browser tests' own building, never Cesium ion. */
  readonly VITE_SCENE3D?: string;
  /** Cesium ion access token. Public once built: the live one only works on the site's address. */
  readonly VITE_CESIUM_ION_TOKEN?: string;
}

/** Where the site serves Cesium's run-time files (vite.config.ts), e.g. `/cesium/1.148.1/`. */
declare const __CESIUM_BASE__: string;
