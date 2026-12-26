import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';
import { AlpsArrow } from './AlpsArrow';
import {
  ALPS_GLOW_LAYER,
  ALPS_LAYERS,
  ALPS_NAMES,
  ALPS_NAMES_LAYER,
  ALPS_SOURCE,
  alpsFeatures,
  alpsGlowFilter,
  alpsNamesFilter,
  namesUnder,
} from './alpsLayer';
import { FIRST_LINE_LAYER } from './mapStyle';
import { useAlpsNow } from './useAlpsNow';
import type { MapView } from './useMapView';

interface Props {
  map: MapLibreMap;
  view: MapView;
  onArrow: () => void;
}

/** Heat, glow and names on the summits the Moon passes today, and the arrow to one out of view. */
export function AlpsLayer({ map, view, onArrow }: Props) {
  const { status, summits, around, best } = useAlpsNow();

  // The heat and glow exist only while the alignments are ready.
  const data = useMemo(
    () => (status === 'ready' ? alpsFeatures(summits) : null),
    [status, summits],
  );
  useEffect(() => {
    const source = map.getSource<GeoJSONSource>(ALPS_SOURCE);
    if (!data) {
      if (!source) return;
      for (const layer of ALPS_LAYERS) map.removeLayer(layer.id);
      if (map.getLayer(ALPS_NAMES_LAYER)) map.removeLayer(ALPS_NAMES_LAYER);
      map.removeSource(ALPS_SOURCE);
    } else if (source) {
      void source.setData(data);
    } else {
      map.addSource(ALPS_SOURCE, { type: 'geojson', data });
      // Under the direction lines, so the heat never hides them.
      for (const layer of ALPS_LAYERS) map.addLayer(layer, FIRST_LINE_LAYER);
      // Names on top, so no line crosses them. They need the style's glyphs (the e2e stub has none).
      if (map.getStyle().glyphs) map.addLayer(ALPS_NAMES);
    }
  }, [map, data]);

  // The glow and the names pick summits by id. Keyed by the ids, not the list: scrubbing time
  // changes nothing until they change, and the heat's data is never sent again for it.
  const aroundKey = around.map((s) => s.id).join(',');
  useEffect(() => {
    if (!data) return;
    map.setFilter(ALPS_GLOW_LAYER, alpsGlowFilter(idsOf(aroundKey)));
  }, [map, data, aroundKey]);
  // The summit the Moon is around now is named by its marker: not twice. And no name runs under
  // the map's buttons.
  const underKey = useMemo(() => {
    const names = summits.map((s) => ({ id: s.id, name: s.name, at: view.project(s) }));
    return namesUnder(names, view.over).join(',');
  }, [view, summits]);
  const [marked = ''] = aroundKey.split(',');
  useEffect(() => {
    if (!data || !map.getLayer(ALPS_NAMES_LAYER)) return;
    map.setFilter(ALPS_NAMES_LAYER, alpsNamesFilter([...idsOf(marked), ...idsOf(underKey)]));
  }, [map, data, marked, underKey]);

  // The arrow points at the summit the Moon is around now, else at the day's best, if out of view.
  const [aroundNow] = around;
  const targets = useMemo(
    () => [...new Set([aroundNow, best])].filter((s) => s !== undefined && s !== null),
    [aroundNow, best],
  );
  const pointing = targets.length > 0;
  useEffect(() => {
    if (!pointing) onArrow();
  }, [pointing, onArrow]);
  return pointing ? <AlpsArrow map={map} targets={targets} onPlaced={onArrow} /> : null;
}

const idsOf = (key: string) => (key ? key.split(',').map(Number) : []);
