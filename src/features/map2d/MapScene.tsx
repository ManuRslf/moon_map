import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { AlpsLayer } from './AlpsLayer';
import { showWhole, useCamera } from './camera';
import { CloudLayer } from './CloudLayer';
import { CompassBeam } from './CompassBeam';
import { EventBuzz } from './EventBuzz';
import { landLoadingPage } from './loadingPage';
import { MapControls } from './MapControls';
import { lineLengthKm } from './mapData';
import { MapMarker } from './MapMarker';
import { MoonLayer } from './MoonLayer';
import styles from './MoonMap.module.css';
import { moveObserver } from './moveObserver';
import { UndoMove } from './UndoMove';
import { useMapView } from './useMapView';

interface Props {
  map: MapLibreMap;
  elevation: ElevationProvider;
  weather: WeatherProvider;
  onCloudsFailed: (failed: boolean) => void;
}

/**
 * Everything drawn on a ready map. Nothing here follows the time: each part that does (the Moon,
 * the summits, the compass, the clouds) reads it for itself, so that scrubbing renders only those.
 */
export function MapScene({ map, elevation, weather, onCloudsFailed }: Props) {
  useCamera(map);
  const observer = useAppStore((s) => s.observer);
  const { view, again } = useMapView(map);
  const { bounds } = view;
  useEffect(
    () =>
      landLoadingPage(
        () => map.getContainer().querySelector(`.${styles.phase}`)?.firstElementChild,
      ),
    [map],
  );
  const lengthKm = useMemo(() => lineLengthKm(observer, bounds), [observer, bounds]);

  const [movingMoon, setMovingMoon] = useState(false);
  const moonButton = useRef<HTMLButtonElement>(null);
  const moveMoon = (on: boolean) => {
    setMovingMoon(on);
    if (on) showWhole(map);
  };
  useEffect(() => {
    if (!movingMoon) return;
    const box = map.getContainer().parentElement;
    // On the document, after the page's own parts: a button's tip takes the key first.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (!(event.target instanceof Node && box?.contains(event.target))) return;
      event.preventDefault();
      setMovingMoon(false);
      moonButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [map, movingMoon]);

  return (
    <>
      {/* First, so that everything else lies over it. */}
      <CompassBeam map={map} lengthKm={lengthKm} />
      <MoonLayer map={map} lengthKm={lengthKm} view={view} movingMoon={movingMoon} />
      <AlpsLayer map={map} view={view} onArrow={again} />
      <MapMarker map={map} at={observer} onDragEnd={(at) => moveObserver(at, elevation)}>
        <span className={styles.observer} role="img" aria-label="Observer" />
      </MapMarker>
      <UndoMove map={map} elevation={elevation} />
      <MapControls
        map={map}
        elevation={elevation}
        movingMoon={movingMoon}
        onMoveMoon={moveMoon}
        moonButton={moonButton}
      />
      <EventBuzz />
      <CloudLayer map={map} weather={weather} onFailed={onCloudsFailed} />
    </>
  );
}
