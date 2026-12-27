import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';
import { useAppStore } from '../../app/store';
import { onMercatorMap } from '../../core/geo/mercator';
import { compassStatus, facesAzimuth } from '../shared/compassStatus';
import { useMoonSky } from '../shared/moonSky';
import { beamPolygon } from './beam';
import { followCompass } from './followCompass';
import { keepAwake } from './keepAwake';
import styles from './MoonMap.module.css';
import { PlaceDrawing } from './PlaceDrawing';

/**
 * Where the phone points: a wedge from the place, as long as the direction lines. The map turns with
 * it, and the screen stays on while it does.
 */
export function CompassBeam({ map, lengthKm }: { map: MapLibreMap; lengthKm: number }) {
  const place = useAppStore((s) => s.observer);
  const from = useMemo(() => onMercatorMap(place), [place]);
  const compass = useAppStore((s) => s.compass);
  const { azimuthDeg } = useMoonSky().position;
  const reading = compass.status === 'on' ? compass.reading : null;
  const facing =
    reading !== null && facesAzimuth(reading.headingDeg, reading.halfWidthDeg, azimuthDeg);
  const beam = useMemo(
    () => (reading ? beamPolygon(from, reading.headingDeg, reading.halfWidthDeg, lengthKm) : []),
    [from, reading, lengthKm],
  );
  useEffect(() => followCompass(map), [map]);
  const pointing = reading !== null;
  useEffect(() => (pointing ? keepAwake() : undefined), [pointing]);
  return (
    <PlaceDrawing
      map={map}
      from={from}
      points={beam}
      className={styles.beam}
      data-facing={facing}
      data-testid="compass-beam"
    >
      <path />
    </PlaceDrawing>
  );
}

/** "Pointing ESE", "Facing the Moon", or why the compass is off: nothing while it is off. */
export function CompassStatus() {
  const compass = useAppStore((s) => s.compass);
  return compassStatus(compass, useMoonSky().position);
}
