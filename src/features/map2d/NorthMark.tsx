import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../app/store';
import { IconNorth } from '../shared/icons';
import styles from './MapControls.module.css';

/** A small arrow over an N: up, or wherever north is while the map turns with the phone. */
export function NorthMark({ map }: { map: MapLibreMap }) {
  const mark = useRef<HTMLSpanElement>(null);
  const up = useAppStore((s) => s.mapBearing === 0);
  useEffect(() => {
    const turn = () => {
      mark.current?.style.setProperty('transform', `rotate(${(-map.getBearing()).toFixed(1)}deg)`);
    };
    turn();
    map.on('rotate', turn);
    return () => {
      map.off('rotate', turn);
    };
  }, [map]);
  return (
    <span ref={mark} className={styles.north} role="img" aria-label={up ? 'North is up' : 'North'}>
      <IconNorth />N
    </span>
  );
}
