import { useAppStore } from '../../app/store';
import { viewingQuality } from '../../core/astro/viewing';
import { outlookOf } from '../../core/weather/verdict';
import { useMoonSky } from '../shared/moonSky';
import { useWeatherNow } from '../shared/useWeatherNow';
import { verdictText } from './verdict';

/** Why the clouds are unknown at `time`. */
export function unknownClouds(
  { status, forecast }: ReturnType<typeof useWeatherNow>,
  time: Date,
): string {
  if (status === 'loading') return 'Checking the clouds';
  if (status === 'failed') return 'Cloud forecast couldn’t load';
  const [first = 0] = forecast?.hours ?? [];
  return time.getTime() < first ? 'No cloud forecast for the past' : 'Clouds not known yet';
}

/** Is now a good time to see the Moon, clouds included: the arrow to show and the words for it. */
export function useVerdict() {
  const { position, illumination, sunAltitudeDeg } = useMoonSky();
  const weather = useWeatherNow();
  const instant = useAppStore((s) => s.instant);
  const { clouds } = weather;
  const quality = viewingQuality({
    moonAltitudeDeg: position.altitudeDeg,
    illuminatedFraction: illumination.illuminatedFraction,
    sunAltitudeDeg,
  });
  const verdict = outlookOf(quality, clouds);
  const unknown = unknownClouds(weather, instant);
  return { outlook: verdict.outlook, ...verdictText({ quality, verdict, clouds, unknown }) };
}
