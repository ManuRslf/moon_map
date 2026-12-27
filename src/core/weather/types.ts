/** One value an hour; null where the forecast has none. */
export type Hourly = readonly (number | null)[];

/** The cloud layers, rain, visibility and kind of weather, hour by hour. */
export interface LayerSeries {
  /** Cloud cover near the ground, half-way up and high up, percent. */
  low: Hourly;
  mid: Hourly;
  high: Hourly;
  /** Rain and snow fallen in the hour before, mm of water. */
  rainMm: Hourly;
  visibilityM: Hourly;
  /** The kind of weather, a WMO code (`weatherOf`). */
  code: Hourly;
}

/** The weather forecast for one place. */
export interface PlaceForecast {
  /** The hours it covers, epoch ms, one after the other. Every series has a value for each. */
  hours: readonly number[];
  /** Cloud cover (percent) in each run of the ensemble: how much they differ is the uncertainty. */
  members: readonly Hourly[];
  layers: LayerSeries;
  /** When the ensemble's and the layers' model runs started. */
  runAt: Date;
  layersRunAt: Date;
}

/** The clouds at one time, over all runs. */
export interface Clouds {
  /** Share of the runs with a clear sky (under `CLEAR_BELOW` percent cloud), 0–1. */
  clearChance: number;
  /** Cloud cover, percent: the middle run, and the range that holds 8 runs in 10. */
  median: number;
  low10: number;
  high90: number;
}

/** `LayerSeries` at one time. */
export type Layers = { [K in keyof LayerSeries]: number | null };

/** A point of the map's cloud grid. */
export interface LatticePoint {
  /** Unique to the point, the same for every view it is in. */
  id: string;
  latitude: number;
  longitude: number;
}

/** The expected cloud cover at one grid point, hour by hour. */
export interface CloudSeries {
  /** The first hour, epoch ms. */
  startMs: number;
  /** Percent; `NO_COVER` where the forecast has none. */
  cover: Uint8Array;
}

export const NO_COVER = 255;
