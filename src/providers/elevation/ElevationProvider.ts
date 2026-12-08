export interface ElevationProvider {
  /** Terrain height above sea level in metres. Throws ProviderError on failure. */
  elevationAt: (latitude: number, longitude: number, signal?: AbortSignal) => Promise<number>;
}
