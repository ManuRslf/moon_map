import { Marker, type Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GeoPoint } from '../../core/types';

interface Props {
  map: MapLibreMap;
  at: GeoPoint;
  /** Classes for MapLibre's marker element (fixed for the marker's lifetime). */
  className?: string | undefined;
  /** When set, the marker can be dragged; called with the drop position (longitude may be unwrapped). */
  onDragEnd?: (at: GeoPoint) => void;
  children: ReactNode;
}

/**
 * A MapLibre HTML marker whose content is React: real DOM text, accessible and testable.
 * MapLibre leaves custom marker elements' accessibility to us: label the children.
 */
export function MapMarker({ map, at, className, onDragEnd, children }: Props) {
  const [element] = useState(() => document.createElement('div'));
  const marker = useRef<Marker | null>(null);
  const draggable = onDragEnd !== undefined;
  const { latitude, longitude } = at;
  const currentLngLat = useEffectEvent((): [number, number] => [longitude, latitude]);
  const dropped = useEffectEvent(() => {
    const position = marker.current?.getLngLat();
    if (position) onDragEnd?.({ latitude: position.lat, longitude: position.lng });
  });

  useEffect(() => {
    const created = new Marker({ element, draggable, ...(className && { className }) })
      .setLngLat(currentLngLat())
      .addTo(map);
    marker.current = created;
    if (draggable) created.on('dragend', () => dropped());
    return () => {
      created.remove();
      marker.current = null;
    };
  }, [map, element, draggable, className]);

  useEffect(() => {
    marker.current?.setLngLat([longitude, latitude]);
  }, [latitude, longitude]);

  return createPortal(children, element);
}
