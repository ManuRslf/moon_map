import { useAppStore } from '../../app/store';
import { viewingQuality } from '../../core/astro/viewing';
import { cloudsAt } from '../../core/weather/clouds';
import { outlookOf, type Outlook } from '../../core/weather/verdict';
import { ComputeBoundary } from '../shared/ComputeBoundary';
import controls from '../shared/controls.module.css';
import { formatClock, formatShortDate } from '../shared/format';
import { IconDown, IconInfo, IconSide, IconTry, IconUp } from '../shared/icons';
import { useMoonSky } from '../shared/moonSky';
import { Term } from '../shared/Tip';
import { useWeatherNow } from '../shared/useWeatherNow';
import { cachedNextGoodTime, clearSky, verdictText } from './verdict';
import styles from './Verdict.module.css';

/** The arrow says it at a glance; its shape differs as well as its colour. */
const ARROWS: Record<
  Outlook,
  { name: string; icon: typeof IconUp; className: string | undefined }
> = {
  up: { name: 'Good', icon: IconUp, className: styles.up },
  side: { name: 'Uncertain', icon: IconSide, className: styles.side },
  down: { name: 'Poor', icon: IconDown, className: styles.down },
};

/** Why the clouds are unknown at `time`. */
function unknownClouds({ status, forecast }: ReturnType<typeof useWeatherNow>, time: Date): string {
  if (status === 'loading') return 'checking the clouds…';
  if (status === 'failed') return 'the cloud forecast couldn’t load';
  const [first = 0] = forecast?.hours ?? [];
  return time.getTime() < first ? 'no cloud forecast for the past' : 'clouds not known yet';
}

/** "Wed 23 Dec 2026, 18:00" with a calendar icon: jumps to the next good time. */
function TryLater() {
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const weather = useWeatherNow();
  const { forecast } = weather;
  const { timeZone } = useMoonSky();
  const next = cachedNextGoodTime(observer, instant, refraction, forecast);
  if (!next) return <p className={styles.detail}>No good time in the next 30 days.</p>;
  const when = `${formatShortDate(next.time, timeZone)}, ${formatClock(next.time, timeZone)}`;
  const clouds = forecast && cloudsAt(forecast, next.time);
  return (
    <p className={`${styles.detail} ${styles.later}`}>
      <button
        type="button"
        className={`${controls.button} ${styles.try}`}
        aria-label={`Try ${when}`}
        onClick={() => useAppStore.getState().setInstant(next.time)}
      >
        <IconTry />
        {when}
      </button>
      <span>{clouds ? clearSky(clouds) : unknownClouds(weather, next.time)}</span>
    </p>
  );
}

function VerdictLine() {
  const { position, illumination, sunAltitudeDeg } = useMoonSky();
  const weather = useWeatherNow();
  const { clouds } = weather;
  const unknown = unknownClouds(
    weather,
    useAppStore((s) => s.instant),
  );
  const { illuminatedFraction } = illumination;
  const quality = viewingQuality({
    moonAltitudeDeg: position.altitudeDeg,
    illuminatedFraction,
    sunAltitudeDeg,
  });
  const verdict = outlookOf(quality, clouds);
  const { headline, detail } = verdictText({
    quality,
    verdict,
    clouds,
    unknown,
    altitudeDeg: position.altitudeDeg,
    azimuthDeg: position.azimuthDeg,
    illuminatedFraction,
  });
  const { name, icon: Arrow, className } = ARROWS[verdict.outlook];
  return (
    <>
      <span role="img" aria-label={name} className={`${styles.arrow} ${className}`}>
        <Arrow />
      </span>
      <div className={styles.text} data-testid="verdict">
        <p className={styles.headline}>{headline}</p>
        <p className={styles.detail}>{detail}</p>
        {verdict.outlook === 'down' ? <TryLater /> : null}
      </div>
    </>
  );
}

const FORECAST_TIP =
  'From 51 ECMWF forecasts for this place: the share of them with less than 30% cloud. They reach about 15 days ahead.';

/**
 * Is now a good time to see the Moon, clouds included, and if not, when? An arrow and a short
 * headline for a glance, the reasons below; how the chance is counted waits behind an info icon.
 */
export function Verdict({ className }: { className?: string | undefined }) {
  return (
    <section
      aria-label="Viewing verdict"
      className={className ? `${styles.verdict} ${className}` : styles.verdict}
    >
      <ComputeBoundary>
        <VerdictLine />
      </ComputeBoundary>
      <span className={styles.info}>
        <Term tip={FORECAST_TIP}>
          <IconInfo />
          <span className="visually-hidden">Chance of clear sky</span>
        </Term>
      </span>
    </section>
  );
}
