import { useAppStore, type AppStore } from '../../app/store';
import { cloudsAt, layersAt } from '../../core/weather/clouds';
import type { PlaceForecast } from '../../core/weather/types';
import { memoizeLast } from './memoizeLast';

// Shared by every reader (the verdict, the key, the details): computed once per instant.
const nowOf = memoizeLast((forecast: PlaceForecast | null, instant: Date) => ({
  clouds: forecast && cloudsAt(forecast, instant),
  layers: forecast && layersAt(forecast, instant),
}));

/**
 * The weather at `instant`. `clouds` and `layers` are null while it loads, when it failed, and
 * (status `ready`) when the forecast doesn't reach that time.
 */
export function weatherNow(weather: AppStore['weather'], instant: Date) {
  const forecast = weather.status === 'ready' ? weather.forecast : null;
  return { status: weather.status, forecast, ...nowOf(forecast, instant) };
}

/** The weather at the current instant. */
export function useWeatherNow() {
  return weatherNow(
    useAppStore((s) => s.weather),
    useAppStore((s) => s.instant),
  );
}
