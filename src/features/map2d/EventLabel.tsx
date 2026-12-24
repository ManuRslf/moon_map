import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import type { DirectionLine } from './mapData';
import { MapMarker } from './MapMarker';
import { DIRECTION_COLORS } from './mapStyle';
import styles from './MoonMap.module.css';
import { slideLabel } from './slideLabel';

/** "Moonset Thu 09:29" on its line, slid along where the screen's edge or the buttons would cut it. */
export function EventLabel({ map, line }: { map: MapLibreMap; line: DirectionLine }) {
  const label = useRef<HTMLSpanElement>(null);
  const { labelAt, kind, label: text } = line;
  // Not a layout effect: the marker joins the page in its own effect, and has no size before.
  useEffect(() => {
    if (label.current) slideLabel(map, labelAt, label.current);
  }, [map, labelAt]);
  return (
    <MapMarker map={map} at={labelAt} className={styles.passive}>
      <span ref={label} className={styles.label} style={{ color: DIRECTION_COLORS[kind] }}>
        {text}
      </span>
    </MapMarker>
  );
}
