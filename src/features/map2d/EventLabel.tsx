import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, type CSSProperties } from 'react';
import type { GeoPoint } from '../../core/types';
import type { DirectionKind } from './directions';
import type { Size } from './labelLayout';
import { MapMarker } from './MapMarker';
import { DIRECTION_COLORS } from './mapStyle';
import styles from './MoonMap.module.css';
import { useSize } from './useSize';

interface Props {
  map: MapLibreMap;
  kind: DirectionKind;
  text: string;
  /** Its place on its line; null while there is no room for it, or its size isn't known yet. */
  at: GeoPoint | null;
  /** Where it waits meanwhile, unseen. */
  home: GeoPoint;
  /** Moved right and down from its place, px: off the screen's edge, the buttons, another label. */
  shift: number;
  lift: number;
  onSize: (size: Size) => void;
}

/** "Moonset Thu 09:29" on its line. */
export function EventLabel({ map, kind, text, at, home, shift, lift, onSize }: Props) {
  const [ref, size] = useSize();
  const report = useEffectEvent(onSize);
  useEffect(() => {
    if (size) report(size);
  }, [size]);
  const style: CSSProperties = {
    color: DIRECTION_COLORS[kind],
    transform: `translate(${String(shift)}px, ${String(lift)}px)`,
  };
  return (
    <MapMarker map={map} at={at ?? home} className={styles.passive}>
      <span ref={ref} className={styles.label} style={style} data-shown={at !== null}>
        {text}
      </span>
    </MapMarker>
  );
}
