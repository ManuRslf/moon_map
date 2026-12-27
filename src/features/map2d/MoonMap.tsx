import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { GPUInitializationError, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { selectMapPadding, useAppStore } from '../../app/store';
import type { GeoPoint } from '../../core/types';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { dropLoadingPage } from './loadingPage';
import { MapCredits } from './MapCredits';
import { MapScene } from './MapScene';
import {
  DEFAULT_ZOOM,
  DIRECTION_LAYERS,
  DIRECTIONS_SOURCE,
  MAP_UNAVAILABLE,
  NOTHING,
  STYLE_URL,
} from './mapStyle';
import styles from './MoonMap.module.css';
import { moveObserver } from './moveObserver';
import { createSingleTap } from './singleTap';

setWorkerUrl(workerUrl);

const NO_WEBGL =
  "The map needs WebGL 2, which this browser doesn't provide. Everything else works.";
const PART_FAILED = "Part of the map couldn't be loaded.";
const ALPS_FAILED = "Mountain heights couldn't load: Alps alignments are unavailable for now.";
const CLOUDS_FAILED = "The clouds couldn't load on the map.";
/** A transparent pixel for sprite images a style names but doesn't ship (e.g. "wood-pattern"). */
const BLANK_IMAGE = { width: 1, height: 1, data: new Uint8Array(4) };

type MapState =
  | { status: 'loading' }
  | { status: 'ready'; map: MapLibreMap }
  | { status: 'failed'; message: string };

interface Props {
  elevation: ElevationProvider;
  weather: WeatherProvider;
}

/** The 2D map: starts it, says what went wrong, and hands it to the scene once it can be drawn on. */
export function MoonMap({ elevation, weather }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<MapState>({ status: 'loading' });
  const [partFailed, setPartFailed] = useState(false);
  const [cloudsFailed, setCloudsFailed] = useState(false);
  const alpsFailed = useAppStore((s) => s.alps.status === 'failed');
  const onMapClick = useEffectEvent((at: GeoPoint) => moveObserver(at, elevation));

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const start = useAppStore.getState().observer;
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: STYLE_URL,
        center: [start.longitude, start.latitude],
        zoom: DEFAULT_ZOOM,
        // The app writes the credits itself (MapCredits): one line, the rest behind an "i".
        attributionControl: false,
        // Flat, and north-up: azimuths read naturally. Only the compass turns it (followCompass),
        // and near north it stays where the phone points.
        bearingSnap: 0,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
      });
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.setPadding(selectMapPadding(useAppStore.getState()));
    } catch (error) {
      // Reported from a task, like the map's own events: no synchronous setState in an effect.
      const message = error instanceof GPUInitializationError ? NO_WEBGL : MAP_UNAVAILABLE;
      const report = setTimeout(() => {
        setState({ status: 'failed', message });
      });
      return () => {
        clearTimeout(report);
      };
    }
    let loaded = false;
    // A tap sets the observer, a double tap zooms: a tap has to wait to be sure it is alone.
    const singleTap = createSingleTap<GeoPoint>((at) => {
      onMapClick(at);
    });
    map.getCanvasContainer().addEventListener('pointerdown', (e) => {
      singleTap.press({ x: e.clientX, y: e.clientY }, e.timeStamp);
    });
    map.on('dragstart', singleTap.dragged);
    map.setMissingStyleImageResolver((id) => {
      map.addImage(id, BLANK_IMAGE);
    });
    // Having a listener also keeps MapLibre from logging these to the console. Only a failure
    // before the map could load at all (style, worker) is fatal; a failed tile is a notice.
    map.on('error', (e) => {
      if (loaded || 'tile' in e || 'sourceId' in e) setPartFailed(true);
      else setState({ status: 'failed', message: MAP_UNAVAILABLE });
    });
    // The style is enough to draw on: the Moon and its lines don't wait for the map's tiles.
    map.once('style.load', () => {
      loaded = true;
      map.addSource(DIRECTIONS_SOURCE, { type: 'geojson', data: NOTHING });
      for (const layer of DIRECTION_LAYERS) map.addLayer(layer);
      setState({ status: 'ready', map });
    });
    // Every tile in view is drawn: what is not needed at once may load now.
    map.once('load', () => useAppStore.getState().setMapDrawn());
    map.on('click', (e) => {
      // Clicks on markers (the observer, Undo) bubble up to the map: they don't move anyone. By the
      // path they took, not their target's parents: a button gone once pressed has none left.
      const onMarker = e.originalEvent
        .composedPath()
        .some((part) => part instanceof Element && part.matches('.maplibregl-marker'));
      if (onMarker) return;
      singleTap.tap({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
    });
    return () => {
      singleTap.stop();
      map.remove();
    };
  }, []);

  // More info has a time slider of its own: the date and the time leave the map to it.
  const timeShown = useAppStore((s) => s.openCard !== 'info');

  useEffect(() => {
    if (state.status === 'failed') dropLoadingPage();
  }, [state.status]);

  return (
    <div className={styles.map}>
      <div ref={container} className={styles.canvas} />
      <div className={styles.moonlight} aria-hidden="true" />
      <div className={styles.shade} data-on={timeShown} aria-hidden="true" />
      {state.status === 'ready' ? (
        <MapScene
          map={state.map}
          elevation={elevation}
          weather={weather}
          onCloudsFailed={setCloudsFailed}
        />
      ) : null}
      {state.status === 'failed' ? (
        <p className={styles.failed} role="status">
          {state.message}
        </p>
      ) : null}
      <div className={styles.bottom}>
        {state.status === 'ready' && (partFailed || cloudsFailed || alpsFailed) ? (
          <p className={styles.notice} role="status">
            {[partFailed && PART_FAILED, cloudsFailed && CLOUDS_FAILED, alpsFailed && ALPS_FAILED]
              .filter(Boolean)
              .join(' ')}
          </p>
        ) : null}
        <MapCredits map={state.status === 'ready' ? state.map : null} />
      </div>
    </div>
  );
}
