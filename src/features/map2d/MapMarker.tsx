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
  /**
   * When set, the marker can be dragged; called with the pointer's place as it moves. The marker
   * itself stays at `at`, wherever the answer puts that: it never shows a place that isn't so.
   */
  onDrag?: (at: GeoPoint) => void;
  children: ReactNode;
}

/**
 * A MapLibre HTML marker whose content is React: real DOM text, accessible and testable.
 * MapLibre leaves custom marker elements' accessibility to us: label the children.
 */
export function MapMarker({ map, at, className, onDragEnd, onDrag, children }: Props) {
  const [element] = useState(() => document.createElement('div'));
  const marker = useRef<Marker | null>(null);
  const draggable = onDragEnd !== undefined || onDrag !== undefined;
  const { latitude, longitude } = at;
  const currentLngLat = useEffectEvent((): [number, number] => [longitude, latitude]);
  const report = useEffectEvent((event: 'drag' | 'dragend') => {
    const position = marker.current?.getLngLat();
    if (!position) return;
    const call = event === 'drag' ? onDrag : onDragEnd;
    call?.({ latitude: position.lat, longitude: position.lng });
    // MapLibre has moved it under the pointer; the next `at`, if there is one, comes after this.
    if (onDrag) marker.current?.setLngLat([longitude, latitude]);
  });

  useEffect(() => {
    const created = new Marker({ element, draggable, ...(className && { className }) })
      .setLngLat(currentLngLat())
      .addTo(map);
    marker.current = created;
    if (draggable) {
      created.on('drag', () => report('drag'));
      created.on('dragend', () => report('dragend'));
    }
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
