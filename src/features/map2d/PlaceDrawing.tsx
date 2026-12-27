import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useRef, type ComponentPropsWithoutRef } from 'react';
import { onMercatorMap, toMercator } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import { WORLD_PX } from './flatProjection';
import { MapMarker } from './MapMarker';
import styles from './MoonMap.module.css';

interface Props extends Omit<ComponentPropsWithoutRef<'svg'>, 'from' | 'points'> {
  map: MapLibreMap;
  from: GeoPoint;
  /** What to draw, from the place on; nothing when empty. The children are the paths it goes into. */
  points: readonly GeoPoint[];
}

/**
 * A line or a shape from the place, drawn by the page over the map, not by the map: for what moves
 * with the time or the phone. The map would draw itself whole again at every step, and a little
 * behind; this is in step with every zoom and turn of it.
 */
export function PlaceDrawing({ map, from, points, className, ...svgProps }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  // From the place, as shares of the world's width: a zoom only scales them, a turn only turns them.
  const shares = useMemo(() => {
    const start = toMercator(from);
    return points.map((point) => {
      const { x, y } = toMercator(onMercatorMap(point));
      return [x - start.x, y - start.y] as const;
    });
  }, [from, points]);
  useEffect(() => {
    const turn = () => {
      svg.current?.style.setProperty('transform', `rotate(${String(-map.getBearing())}deg)`);
    };
    turn();
    map.on('rotate', turn);
    return () => {
      map.off('rotate', turn);
    };
  }, [map]);
  useEffect(() => {
    const draw = () => {
      const world = WORLD_PX * 2 ** map.getZoom();
      const on = shares.map(([x, y]) => `${(x * world).toFixed(1)} ${(y * world).toFixed(1)}`);
      const d = on.length > 0 ? `M${on.join('L')}` : '';
      for (const path of svg.current?.children ?? []) path.setAttribute('d', d);
    };
    draw();
    map.on('zoom', draw);
    return () => {
      map.off('zoom', draw);
    };
  }, [map, shares]);
  return (
    <MapMarker map={map} at={from} className={styles.passive}>
      <svg
        {...svgProps}
        ref={svg}
        className={`${styles.drawing} ${className ?? ''}`}
        aria-hidden="true"
      />
    </MapMarker>
  );
}
