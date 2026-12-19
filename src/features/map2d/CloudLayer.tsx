import type { ImageSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { useAppStore } from '../../app/store';
import { MERCATOR_MAX_LATITUDE, toMercator } from '../../core/geo/mercator';
import type { MapView } from '../../core/weather/lattice';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { CHECK_MS } from '../shared/forecastRefresh';
import { weatherNow } from '../shared/useWeatherNow';
import { createCloudCompute } from './cloudCompute';
import { createCloudEngine, type CloudImage } from './cloudEngine';
import { cloudCorners, layerUnderNames } from './cloudLayerStyle';

const CLOUDS = 'clouds';
const ATTRIBUTION = 'Clouds: ECMWF via <a href="https://open-meteo.com/">Open-Meteo.com</a>';

/** The whole canvas, under the panels too. */
function viewOf(map: MapLibreMap): MapView {
  const { clientWidth, clientHeight } = map.getCanvas();
  const at = (x: number, y: number) => {
    const { lng, lat } = map.unproject([x, y]);
    const latitude = Math.min(MERCATOR_MAX_LATITUDE, Math.max(-MERCATOR_MAX_LATITUDE, lat));
    return toMercator({ latitude, longitude: lng });
  };
  const northWest = at(0, 0);
  const southEast = at(clientWidth, clientHeight);
  return {
    west: northWest.x,
    north: northWest.y,
    east: southEast.x,
    south: southEast.y,
    zoom: map.getZoom(),
  };
}

function show(map: MapLibreMap, { bitmap, region }: CloudImage) {
  const coordinates = cloudCorners(region);
  if (!map.getSource(CLOUDS)) {
    map.addSource(CLOUDS, { type: 'image', coordinates });
    // Not among an image source's options, but credited like any source's.
    const source = map.getSource(CLOUDS);
    if (source) source.attribution = ATTRIBUTION;
    map.addLayer(
      { id: CLOUDS, type: 'raster', source: CLOUDS, paint: { 'raster-fade-duration': 0 } },
      layerUnderNames(map.getStyle().layers),
    );
  }
  map.getSource<ImageSource>(CLOUDS)?.updateImage({ image: bitmap, coordinates });
}

function hide(map: MapLibreMap) {
  if (!map.getSource(CLOUDS)) return;
  map.removeLayer(CLOUDS);
  map.removeSource(CLOUDS);
}

/**
 * The forecast clouds on the map, under its place names: as much cloud as forecast, in drawn
 * shapes. Follows the map, the time and the Clouds setting without rendering anything itself.
 */
export function CloudLayer({
  map,
  weather,
  onFailed,
}: {
  map: MapLibreMap;
  weather: WeatherProvider;
  /** There are no clouds on the map because they couldn't be loaded, or there are again. */
  onFailed: (failed: boolean) => void;
}) {
  useEffect(() => {
    const engine = createCloudEngine({
      weather,
      compute: createCloudCompute(),
      onState: (state) => {
        onFailed(state.status === 'failed');
        if (state.status === 'ready') show(map, state.image);
        else hide(map);
      },
    });
    const feed = () => {
      const { weather: place, instant, showClouds } = useAppStore.getState();
      // Until the place's forecast is here, whether it reaches this time is not known.
      if (showClouds && place.status === 'loading') {
        engine.retime(instant);
        return;
      }
      const { forecast, clouds } = weatherNow(place, instant);
      const { clientWidth: width, clientHeight: height } = map.getCanvas();
      const on = showClouds && (!forecast || clouds !== null) && width > 0 && height > 0;
      engine.update({ on, view: viewOf(map), width, height, time: instant });
    };
    feed();
    const unsubscribe = useAppStore.subscribe(feed);
    map.on('moveend', feed);
    // A failed or old forecast is looked at again while nothing else happens.
    const timer = setInterval(feed, CHECK_MS);
    return () => {
      clearInterval(timer);
      map.off('moveend', feed);
      unsubscribe();
      engine.dispose();
    };
  }, [map, weather, onFailed]);
  return null;
}
