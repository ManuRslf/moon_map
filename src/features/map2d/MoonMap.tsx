import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {
  GPUInitializationError,
  Map as MapLibreMap,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { selectMapPadding, useAppStore } from '../../app/store';
import { roundObserver } from '../../app/urlState';
import { normalizeAngle } from '../../core/geo/angles';
import type { GeoPoint } from '../../core/types';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { formatPercent, phaseLabel } from '../shared/format';
import { lookUpElevation } from '../shared/lookUpElevation';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';
import { AlpsArrow } from './AlpsArrow';
import { beamPolygon, toBeamCollection } from './beam';
import { compassStatus, facesAzimuth } from '../shared/compassStatus';
import {
  ALPS_ATTRIBUTION,
  ALPS_GLOW_LAYER,
  ALPS_LAYERS,
  ALPS_NAMES,
  ALPS_NAMES_LAYER,
  ALPS_SOURCE,
  alpsFeatures,
  alpsGlowFilter,
  alpsNamesFilter,
} from './alpsLayer';
import { CloudLayer } from './CloudLayer';
import { MapControls } from './MapControls';
import { directionLines, toFeatureCollection, viewLengths, type ViewBounds } from './mapData';
import { MapMarker } from './MapMarker';
import { MoonHandle } from './MoonHandle';
import { freeRect } from './freeRect';
import {
  BEAM_LAYER,
  BEAM_SOURCE,
  DEFAULT_ZOOM,
  DIRECTION_COLORS,
  DIRECTION_LAYERS,
  DIRECTIONS_SOURCE,
  MAP_UNAVAILABLE,
  STYLE_URL,
} from './mapStyle';
import styles from './MoonMap.module.css';
import { useAlpsNow } from './useAlpsNow';

setWorkerUrl(workerUrl);

const NO_WEBGL =
  "The map needs WebGL 2, which this browser doesn't provide. Everything else works.";
const PART_FAILED = "Part of the map couldn't be loaded.";
const ALPS_FAILED = "Mountain heights couldn't load: Alps alignments are unavailable for now.";
const CLOUDS_FAILED = "The clouds couldn't load on the map.";
const EMPTY = { type: 'FeatureCollection', features: [] } as const;
/** A transparent pixel for sprite images a style names but doesn't ship (e.g. "wood-pattern"). */
const BLANK_IMAGE = { width: 1, height: 1, data: new Uint8Array(4) };

type MapState =
  | { status: 'loading' }
  | { status: 'ready'; map: MapLibreMap }
  | { status: 'failed'; message: string };

/** Bounds of the part of the map not covered by the cards and panels (the camera padding). */
function visibleBounds(map: MapLibreMap): ViewBounds {
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const canvas = map.getCanvas();
  const northWest = map.unproject([left, top]);
  const southEast = map.unproject([canvas.clientWidth - right, canvas.clientHeight - bottom]);
  return { north: northWest.lat, west: northWest.lng, south: southEast.lat, east: southEast.lng };
}

/** Room the Moon needs around the place to be dragged round it, px. */
const HANDLE_ROOM = 120;

/**
 * Makes room to drag the Moon: the place in the middle of the free map unless it already has room
 * on every side, and the credit line folded, as MapLibre does when the map is dragged (on a phone
 * it lies over half the map until then).
 */
function showWhole(map: MapLibreMap) {
  const state = useAppStore.getState();
  const { latitude, longitude } = state.observer;
  map
    .getContainer()
    .querySelector<HTMLElement>('.maplibregl-compact-show .maplibregl-ctrl-attrib-button')
    ?.click();
  const { x, y } = map.project([longitude, latitude]);
  const { left, top, right, bottom } = freeRect(map);
  const room = Math.min(x - left, right - x, y - top, bottom - y);
  if (room < HANDLE_ROOM) {
    map.easeTo({ center: [longitude, latitude], padding: selectMapPadding(state) });
  }
}

interface Props {
  elevation: ElevationProvider;
  weather: WeatherProvider;
  /** This build has the 3D view. */
  can3d: boolean;
}

/** The observer, the Moon's direction now and the day's rise/set directions on a 2D map. */
export function MoonMap({ elevation, weather, can3d }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<MapState>({ status: 'loading' });
  const [bounds, setBounds] = useState<ViewBounds | null>(null);
  const [partFailed, setPartFailed] = useState(false);
  const [cloudsFailed, setCloudsFailed] = useState(false);
  const [movingMoon, setMovingMoon] = useState(false);
  const moonButton = useRef<HTMLButtonElement>(null);

  const observer = useAppStore((s) => s.observer);
  const sky = useMoonSky();
  const alps = useAlpsNow();

  const moveObserver = ({ latitude, longitude }: GeoPoint) => {
    const { observer: current, setObserver } = useAppStore.getState();
    const next = roundObserver({
      latitude,
      longitude: normalizeAngle(longitude + 180) - 180,
      elevationM: 0,
    });
    // A click on the observer's own spot (e.g. the 2nd click of a double-click) changes nothing.
    if (next.latitude === current.latitude && next.longitude === current.longitude) return;
    setObserver(next, null, { elevationKnown: false, source: 'map' });
    void lookUpElevation(elevation);
  };
  const onMapClick = useEffectEvent(moveObserver);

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
        // A click sets the observer, so double-click must not also zoom. North-up and flat:
        // label placement uses the axis-aligned view bounds, and azimuths read naturally.
        doubleClickZoom: false,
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
    map.setMissingStyleImageResolver((id) => {
      map.addImage(id, BLANK_IMAGE);
    });
    // Having a listener also keeps MapLibre from logging these to the console. Only a failure
    // before the map could load at all (style, worker) is fatal; a failed tile is a notice.
    map.on('error', (e) => {
      if (loaded || 'tile' in e || 'sourceId' in e) setPartFailed(true);
      else setState({ status: 'failed', message: MAP_UNAVAILABLE });
    });
    map.on('load', () => {
      loaded = true;
      map.addSource(DIRECTIONS_SOURCE, { type: 'geojson', data: EMPTY });
      for (const layer of DIRECTION_LAYERS) map.addLayer(layer);
      // The compass beam goes under the direction lines, so the Moon's line stays on top.
      map.addSource(BEAM_SOURCE, { type: 'geojson', data: EMPTY });
      map.addLayer(BEAM_LAYER, DIRECTION_LAYERS[0]?.id);
      setBounds(visibleBounds(map));
      setState({ status: 'ready', map });
    });
    map.on('moveend', () => {
      setBounds(visibleBounds(map));
    });
    map.on('click', (e) => {
      // Clicks on markers (the observer, labels) bubble up to the map: they don't move anyone.
      const target = e.originalEvent.target;
      if (target instanceof Element && target.closest('.maplibregl-marker')) return;
      onMapClick({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
    });
    return () => {
      map.remove();
    };
  }, []);

  const lines = useMemo(
    () => (bounds ? directionLines(observer, sky, viewLengths(observer, bounds)) : []),
    [observer, sky, bounds],
  );

  // Where the phone points: a wedge from the observer, as long as the direction lines.
  const compass = useAppStore((s) => s.compass);
  const beam = useMemo(() => {
    if (compass.status !== 'on' || !bounds) return EMPTY;
    const { headingDeg, halfWidthDeg } = compass.reading;
    const { lengthKm } = viewLengths(observer, bounds);
    return toBeamCollection(
      beamPolygon(observer, headingDeg, halfWidthDeg, lengthKm),
      facesAzimuth(headingDeg, halfWidthDeg, sky.position.azimuthDeg),
    );
  }, [compass, bounds, observer, sky.position.azimuthDeg]);
  useEffect(() => {
    if (state.status !== 'ready') return;
    void state.map.getSource<GeoJSONSource>(BEAM_SOURCE)?.setData(beam);
  }, [state, beam]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const source = state.map.getSource<GeoJSONSource>(DIRECTIONS_SOURCE);
    // Worker-side failures arrive as map `error` events, not as a rejected promise.
    void source?.setData(toFeatureCollection(lines));
  }, [state, lines]);

  // The Alps heat and glow exist only while the alignments are ready: their credit line with them.
  const alpsData = useMemo(
    () => (alps.status === 'ready' ? alpsFeatures(alps.summits) : null),
    [alps.status, alps.summits],
  );
  useEffect(() => {
    if (state.status !== 'ready') return;
    const { map } = state;
    const source = map.getSource<GeoJSONSource>(ALPS_SOURCE);
    if (!alpsData) {
      if (!source) return;
      for (const layer of ALPS_LAYERS) map.removeLayer(layer.id);
      if (map.getLayer(ALPS_NAMES_LAYER)) map.removeLayer(ALPS_NAMES_LAYER);
      map.removeSource(ALPS_SOURCE);
    } else if (source) {
      void source.setData(alpsData);
    } else {
      map.addSource(ALPS_SOURCE, {
        type: 'geojson',
        data: alpsData,
        attribution: ALPS_ATTRIBUTION,
      });
      // Under the direction lines, so the heat never hides them.
      for (const layer of ALPS_LAYERS) map.addLayer(layer, DIRECTION_LAYERS[0]?.id);
      // Names on top, so no line crosses them. They need the style's glyphs (the e2e stub has none).
      if (map.getStyle().glyphs) map.addLayer(ALPS_NAMES);
    }
  }, [state, alpsData]);
  // The glow and the names pick the summits the Moon is around by id. Keyed by the ids, not the list: scrubbing
  // time changes nothing until they change, and the heat's data is never sent again for it.
  const aroundKey = alps.around.map((s) => s.id).join(',');
  useEffect(() => {
    if (state.status !== 'ready' || !alpsData) return;
    const ids = aroundKey ? aroundKey.split(',').map(Number) : [];
    state.map.setFilter(ALPS_GLOW_LAYER, alpsGlowFilter(ids));
    // The summit the Moon is around now is named by its marker: not twice.
    if (state.map.getLayer(ALPS_NAMES_LAYER)) {
      state.map.setFilter(ALPS_NAMES_LAYER, alpsNamesFilter(ids[0]));
    }
  }, [state, alpsData, aroundKey]);
  // The arrow points at the summit the Moon is around now, else at the day's best, if out of view.
  const [aroundNow] = alps.around;
  const alpsTargets = useMemo(
    () => [...new Set([aroundNow, alps.best])].filter((s) => s !== undefined && s !== null),
    [aroundNow, alps.best],
  );

  // Cards and panels cover parts of the map: pad the camera so the centre (the observer after a
  // recentre) stays in the visible part. Covers report one at a time (a card hides as a panel
  // shows, each in its own callback), so the padding settles on the next frame, once all have:
  // never an in-between padding to ease towards and back. A camera animation interrupts any
  // running one, so while the map moves (a recentre flight, a drag) the new padding waits for it
  // to end. easeTo jumps when reduced motion is requested.
  const padding = useAppStore(useShallow(selectMapPadding));
  useEffect(() => {
    if (state.status !== 'ready') return;
    const { map } = state;
    const apply = () => {
      map.easeTo({ padding: selectMapPadding(useAppStore.getState()), duration: 200 });
    };
    const frame = requestAnimationFrame(() => {
      if (map.isMoving()) map.once('moveend', apply);
      else apply();
    });
    return () => {
      cancelAnimationFrame(frame);
      map.off('moveend', apply);
    };
  }, [state, padding]);

  // Recentre on every place set by search, the form or a link (even the same place again) — never
  // on the map's own moves or elevation updates. flyTo jumps when reduced motion is requested.
  const externalMoves = useAppStore((s) => s.externalMoves);
  useEffect(() => {
    if (state.status !== 'ready') return;
    const s = useAppStore.getState();
    // The flight carries the current padding: it may have interrupted a padding change.
    state.map.flyTo({
      center: [s.observer.longitude, s.observer.latitude],
      padding: selectMapPadding(s),
    });
  }, [state, externalMoves]);

  const moveMoon = (on: boolean) => {
    setMovingMoon(on);
    if (on && state.status === 'ready') showWhole(state.map);
  };

  const { latitude } = observer;

  const { illuminatedFraction, waxing, phaseName } = sky.illumination;
  const moonDisk = (where: string) => (
    <PhaseDisk
      illuminatedFraction={illuminatedFraction}
      waxing={waxing}
      southernHemisphere={latitude < 0}
      label={`Moon: ${where}, ${phaseLabel(phaseName)}, ${formatPercent(illuminatedFraction)} lit`}
    />
  );
  return (
    <div
      className={styles.map}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !movingMoon) return;
        setMovingMoon(false);
        moonButton.current?.focus();
      }}
    >
      <div ref={container} className={styles.canvas} />
      <div className={styles.moonlight} aria-hidden="true" />
      {state.status === 'ready' ? (
        <>
          {lines.map((line) =>
            line.kind === 'moon' ? (
              movingMoon ? (
                <MoonHandle key="moon-handle" map={state.map} at={line.labelAt}>
                  {moonDisk(line.label)}
                </MoonHandle>
              ) : (
                <MapMarker
                  key="moon"
                  map={state.map}
                  at={line.labelAt}
                  className={`${styles.passive} ${styles.phase}`}
                >
                  {moonDisk(line.label)}
                </MapMarker>
              )
            ) : (
              <MapMarker
                key={line.label}
                map={state.map}
                at={line.labelAt}
                className={styles.passive}
              >
                <span className={styles.label} style={{ color: DIRECTION_COLORS[line.kind] }}>
                  {line.label}
                </span>
              </MapMarker>
            ),
          )}
          {aroundNow ? (
            <MapMarker
              key={`alps-${String(aroundNow.id)}`}
              map={state.map}
              at={aroundNow}
              className={styles.passive}
            >
              <span className={styles.summit}>
                {aroundNow.name}
                {aroundNow.visibility === 'borderline' ? (
                  <span className={styles.summitNote}>may be hidden</span>
                ) : null}
              </span>
            </MapMarker>
          ) : null}
          {alpsTargets.length > 0 ? <AlpsArrow map={state.map} targets={alpsTargets} /> : null}
          <MapMarker map={state.map} at={observer} onDragEnd={moveObserver}>
            <span className={styles.observer} role="img" aria-label="Observer" />
          </MapMarker>
          <MapControls
            map={state.map}
            elevation={elevation}
            movingMoon={movingMoon}
            onMoveMoon={moveMoon}
            moonButton={moonButton}
            compassStatus={compassStatus(compass, sky.position)}
            can3d={can3d}
          />
          <CloudLayer map={state.map} weather={weather} onFailed={setCloudsFailed} />
        </>
      ) : null}
      {state.status === 'failed' ? (
        <p className={styles.failed} role="status">
          {state.message}
        </p>
      ) : null}
      {state.status === 'ready' && (partFailed || cloudsFailed || alps.status === 'failed') ? (
        <p className={styles.notice} role="status">
          {[
            partFailed && PART_FAILED,
            cloudsFailed && CLOUDS_FAILED,
            alps.status === 'failed' && ALPS_FAILED,
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      ) : null}
    </div>
  );
}
