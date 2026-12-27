import { GREAT_ALTITUDE_DEG, type PoorReason, type ViewingQuality } from '../../core/astro/viewing';
import { weatherOf, type Weather } from '../../core/weather/obstacles';
import type { Layers } from '../../core/weather/types';
import type { Verdict } from '../../core/weather/verdict';

/** The situations the verdict has a picture for (VerdictPicture draws them). */
export type Scene =
  | 'clear'
  | 'horizon'
  | 'some-clouds'
  | 'thin-clouds'
  | 'fog'
  | 'covered'
  | 'rain'
  | 'snow'
  | 'storm'
  | 'unknown'
  | 'not-up'
  | 'too-low'
  | 'too-thin';

const POOR: Record<PoorReason, Scene> = { below: 'not-up', low: 'too-low', thin: 'too-thin' };
/** Under clouds that hide the Moon; fog has its own verdict. */
const FALLING: Record<Weather, Scene> = {
  fog: 'covered',
  rain: 'rain',
  snow: 'snow',
  storm: 'storm',
};

/** Which picture goes with a verdict: it shows the same reason as the words beside it. */
export function sceneOf({
  quality,
  verdict,
  layers,
  moonAltitudeDeg,
}: {
  quality: ViewingQuality;
  verdict: Verdict;
  layers: Layers | null;
  moonAltitudeDeg: number;
}): Scene {
  if (quality.quality === 'poor') return POOR[quality.reason];
  if (verdict.because === 'unknown') return 'unknown';
  if (verdict.because === 'fog') return 'fog';
  if (verdict.because === 'thin clouds') return 'thin-clouds';
  if (verdict.because === 'clouds') {
    if (verdict.outlook === 'side') return 'some-clouds';
    const weather = weatherOf(layers?.code ?? null);
    return weather ? FALLING[weather] : 'covered';
  }
  return moonAltitudeDeg < GREAT_ALTITUDE_DEG ? 'horizon' : 'clear';
}
