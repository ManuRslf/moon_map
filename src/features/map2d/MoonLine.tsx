import type { Map as MapLibreMap } from 'maplibre-gl';
import { useMemo } from 'react';
import type { GeoPoint } from '../../core/types';
import { linePath } from './mapData';
import { DIRECTION_COLORS } from './mapStyle';
import styles from './MoonMap.module.css';
import { PlaceDrawing } from './PlaceDrawing';

interface Props {
  map: MapLibreMap;
  from: GeoPoint;
  azimuthDeg: number;
  aboveHorizon: boolean;
  lengthKm: number;
}

/** The line from the place towards the Moon: solid while it is up, dashed below the horizon. */
export function MoonLine({ map, from, azimuthDeg, aboveHorizon, lengthKm }: Props) {
  const points = useMemo(() => linePath(from, azimuthDeg, lengthKm), [from, azimuthDeg, lengthKm]);
  return (
    <PlaceDrawing
      map={map}
      from={from}
      points={points}
      className={styles.moonLine}
      data-up={aboveHorizon}
      stroke={DIRECTION_COLORS.moon}
    >
      <path className={styles.casing} />
      <path />
    </PlaceDrawing>
  );
}
