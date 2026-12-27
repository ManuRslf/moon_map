import type { ImageSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { useAppStore } from '../../app/store';
import { MERCATOR_MAX_LATITUDE, toMercator } from '../../core/geo/mercator';
import type { MapView } from '../../core/weather/lattice';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { CHECK_MS } from '../shared/forecastRefresh';
import { weatherNow } from '../shared/useWeatherNow';
import { createCloudCompute } from './cloudCompute';
import { createCloudFader } from './cloudFader';
import { createCloudEngine, type CloudImage } from './cloudEngine';
import { cloudCorners, layerUnderNames } from './cloudLayerStyle';
import { allRoundView } from './cloudView';

/** Two layers taking turns, so that one hour can fade into the next. */
const CLOUDS = ['clouds-0', 'clouds-1'] as const;
/** How long one hour takes to melt into the next, ms. */
const FADE_MS = 300;
/**
 * Every change of the clouds redraws the map, so they follow the time once it has rested this long,
 * or, on a long drag of the slider, this often.
 */
const REST_MS = 150;
const FOLLOW_MS = 1200;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const fadeMs = () => (reducedMotion.matches ? 0 : FADE_MS);

/** The part of the world to cloud and its size on the screen: the whole canvas, under the panels too. */
function seen(map: MapLibreMap): { view: MapView; width: number; height: number } {
  const { clientWidth, clientHeight } = map.getCanvas();
  if (useAppStore.getState().compass.status === 'on' || map.getBearing() !== 0) {
    const { lat, lng } = map.getCenter();
    const { view, side } = allRoundView(
      toMercator({ latitude: lat, longitude: lng }),
      map.project([lng, lat]),
      { width: clientWidth, height: clientHeight },
      map.getZoom(),
    );
    return { view, width: side, height: side };
  }
  const at = (x: number, y: number) => {
    const { lng, lat } = map.unproject([x, y]);
    const latitude = Math.min(MERCATOR_MAX_LATITUDE, Math.max(-MERCATOR_MAX_LATITUDE, lat));
    return toMercator({ latitude, longitude: lng });
  };
  const northWest = at(0, 0);
  const southEast = at(clientWidth, clientHeight);
  return {
    view: {
      west: northWest.x,
      north: northWest.y,
      east: southEast.x,
      south: southEast.y,
      zoom: map.getZoom(),
    },
    width: clientWidth,
    height: clientHeight,
  };
}

function faderOn(map: MapLibreMap) {
  return createCloudFader<CloudImage>({
    fadeMs,
    put: (slot, { bitmap, region }) => {
      const id = CLOUDS[slot];
      const coordinates = cloudCorners(region);
      if (!map.getSource(id)) {
        map.addSource(id, { type: 'image', coordinates });
        const paint = { 'raster-fade-duration': 0, 'raster-opacity': 0 };
        map.addLayer(
          { id, type: 'raster', source: id, paint },
          layerUnderNames(map.getStyle().layers),
        );
      }
      map.getSource<ImageSource>(id)?.updateImage({ image: bitmap, coordinates });
    },
    fade: (slot, opacity) => {
      map.setPaintProperty(CLOUDS[slot], 'raster-opacity-transition', { duration: fadeMs() });
      map.setPaintProperty(CLOUDS[slot], 'raster-opacity', opacity);
    },
    clear: () => {
      for (const id of CLOUDS) {
        if (!map.getSource(id)) continue;
        map.removeLayer(id);
        map.removeSource(id);
      }
    },
  });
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
    const fader = faderOn(map);
    const engine = createCloudEngine({
      weather,
      compute: createCloudCompute(),
      onState: (state) => {
        onFailed(state.status === 'failed');
        if (state.status === 'ready') fader.show(state.image);
        else fader.hide();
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
      const { view, width, height } = seen(map);
      const on = showClouds && (!forecast || clouds !== null) && width > 0 && height > 0;
      engine.update({ on, view, width, height, time: instant });
    };
    feed();
    let next: ReturnType<typeof setTimeout> | undefined;
    let waitingSince: number | undefined;
    const soon = () => {
      const now = performance.now();
      waitingSince ??= now;
      clearTimeout(next);
      next = setTimeout(
        () => {
          waitingSince = undefined;
          feed();
        },
        Math.min(REST_MS, waitingSince + FOLLOW_MS - now),
      );
    };
    const unsubscribe = useAppStore.subscribe(soon);
    map.on('moveend', feed);
    // A failed or old forecast is looked at again while nothing else happens.
    const timer = setInterval(feed, CHECK_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(next);
      map.off('moveend', feed);
      unsubscribe();
      engine.dispose();
      fader.stop();
    };
  }, [map, weather, onFailed]);
  return null;
}
