import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { useAppStore } from '../../app/store';
import { compassStatus, facesAzimuth } from '../shared/compassStatus';
import { useMoonSky } from '../shared/moonSky';
import { beamPolygon, toBeamCollection } from './beam';
import { keepAwake } from './keepAwake';
import { BEAM_SOURCE, NOTHING } from './mapStyle';

/**
 * Where the phone points: a wedge from the place, as long as the direction lines. The screen stays
 * on while it does.
 */
export function CompassBeam({ map, lengthKm }: { map: MapLibreMap; lengthKm: number }) {
  const observer = useAppStore((s) => s.observer);
  const compass = useAppStore((s) => s.compass);
  const { azimuthDeg } = useMoonSky().position;
  const reading = compass.status === 'on' ? compass.reading : null;
  const facing =
    reading !== null && facesAzimuth(reading.headingDeg, reading.halfWidthDeg, azimuthDeg);
  useEffect(() => {
    const beam = reading
      ? toBeamCollection(
          beamPolygon(observer, reading.headingDeg, reading.halfWidthDeg, lengthKm),
          facing,
        )
      : NOTHING;
    void map.getSource<GeoJSONSource>(BEAM_SOURCE)?.setData(beam);
  }, [map, observer, reading, lengthKm, facing]);
  const pointing = reading !== null;
  useEffect(() => (pointing ? keepAwake() : undefined), [pointing]);
  return null;
}

/** "Pointing ESE", "Facing the Moon", or why the compass is off: nothing while it is off. */
export function CompassStatus() {
  const compass = useAppStore((s) => s.compass);
  return compassStatus(compass, useMoonSky().position);
}
