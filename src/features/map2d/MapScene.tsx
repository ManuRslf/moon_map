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
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMovingMoon(false);
      moonButton.current?.focus();
    };
    box?.addEventListener('keydown', onKey);
    return () => {
      box?.removeEventListener('keydown', onKey);
    };
  }, [map, movingMoon]);

  return (
    <>
      <MoonLayer map={map} lengthKm={lengthKm} view={view} movingMoon={movingMoon} />
      <AlpsLayer map={map} view={view} onArrow={again} />
      <CompassBeam map={map} lengthKm={lengthKm} />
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
