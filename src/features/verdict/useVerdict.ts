import { useAppStore } from '../../app/store';
import { skyOf } from '../../core/astro/sun';
import { viewingQuality } from '../../core/astro/viewing';
import { outlookOf } from '../../core/weather/verdict';
import { litOnRight } from '../shared/moonShape';
import { useMoonSky } from '../shared/moonSky';
import { useWeatherNow } from '../shared/useWeatherNow';
import { sceneOf } from './scene';
import { verdictText } from './verdict';
import type { Picture } from './VerdictPicture';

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

/** Is now a good time to see the Moon, clouds included: the picture to show and the words for it. */
export function useVerdict() {
  const { position, illumination, sunAltitudeDeg } = useMoonSky();
  const weather = useWeatherNow();
  const instant = useAppStore((s) => s.instant);
  const southern = useAppStore((s) => s.observer.latitude < 0);
  const { clouds, layers } = weather;
  const quality = viewingQuality({
    moonAltitudeDeg: position.altitudeDeg,
    illuminatedFraction: illumination.illuminatedFraction,
    sunAltitudeDeg,
  });
  const verdict = outlookOf(quality, clouds, layers);
  const unknown = unknownClouds(weather, instant);
  const picture: Picture = {
    scene: sceneOf({ quality, verdict, layers, moonAltitudeDeg: position.altitudeDeg }),
    sky: skyOf(sunAltitudeDeg),
    // Whole percents: the picture is redrawn only when its light has visibly changed.
    lit: Math.round(illumination.illuminatedFraction * 100) / 100,
    onRight: litOnRight(illumination.waxing, southern),
  };
  const words = verdictText({ quality, verdict, clouds, unknown });
  return { outlook: verdict.outlook, picture, ...words };
}
