import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useRef } from 'react';
import { toMercator } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import { WORLD_PX } from './flatProjection';
import { linePath } from './mapData';
import { MapMarker } from './MapMarker';
import { DIRECTION_COLORS } from './mapStyle';
import styles from './MoonMap.module.css';

interface Props {
  map: MapLibreMap;
  from: GeoPoint;
  azimuthDeg: number;
  aboveHorizon: boolean;
  lengthKm: number;
}

/**
 * The line from the place towards the Moon: solid while it is up, dashed below the horizon. Drawn by
 * the page over the map, not by the map: it is the one line that moves with the time, and the map
 * would draw itself whole again at every step of the slider.
 */
export function MoonLine({ map, from, azimuthDeg, aboveHorizon, lengthKm }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  // From the place, as shares of the world's width: a zoom only scales them.
  const points = useMemo(() => {
    const start = toMercator(from);
    return linePath(from, azimuthDeg, lengthKm).map((point) => {
      const { x, y } = toMercator(point);
      return [x - start.x, y - start.y] as const;
    });
  }, [from, azimuthDeg, lengthKm]);
  useEffect(() => {
    const draw = () => {
      const world = WORLD_PX * 2 ** map.getZoom();
      const d = `M${points.map(([x, y]) => `${(x * world).toFixed(1)} ${(y * world).toFixed(1)}`).join('L')}`;
      for (const path of svg.current?.children ?? []) path.setAttribute('d', d);
    };
    draw();
    map.on('zoom', draw);
    return () => {
      map.off('zoom', draw);
    };
  }, [map, points]);
  return (
    <MapMarker map={map} at={from} className={styles.passive}>
      <svg
        ref={svg}
        className={styles.moonLine}
        data-up={aboveHorizon}
        stroke={DIRECTION_COLORS.moon}
        aria-hidden="true"
      >
        <path className={styles.casing} />
        <path />
      </svg>
    </MapMarker>
  );
}
