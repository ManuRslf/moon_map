import { useEffect } from 'react';
import { useAppStore } from '../../app/store';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { CHECK_MS } from '../shared/forecastRefresh';
import { createWeatherEngine } from './weatherEngine';

/** Keeps `weather` in the store up to date with the place. Renders nothing. */
export function Weather({ weather }: { weather: WeatherProvider }) {
  useEffect(() => {
    const engine = createWeatherEngine({
      weather,
      onState: (state) => {
        useAppStore.getState().setWeather(state);
      },
    });
    const feed = () => {
      engine.update(useAppStore.getState().observer);
    };
    feed();
    const unsubscribe = useAppStore.subscribe(feed);
    const timer = setInterval(feed, CHECK_MS);
    return () => {
      clearInterval(timer);
      unsubscribe();
      engine.dispose();
    };
  }, [weather]);
  return null;
}
