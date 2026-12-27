import { useAppStore } from '../../app/store';
import { cloudsAt } from '../../core/weather/clouds';
import type { Outlook } from '../../core/weather/verdict';
import { ComputeBoundary } from '../shared/ComputeBoundary';
import controls from '../shared/controls.module.css';
import { formatPillTime } from '../shared/format';
import { IconChevronRight, IconInfo } from '../shared/icons';
import { useMoonSky } from '../shared/moonSky';
import { SoftHeight, SoftSwap } from '../shared/Soft';
import { Term } from '../shared/Tip';
import { useWeatherNow } from '../shared/useWeatherNow';
import { wording } from '../shared/wording';
import { unknownClouds, useVerdict } from './useVerdict';
import { cachedNextGoodTime, clearSky } from './verdict';
import styles from './Verdict.module.css';
import { VerdictPicture } from './VerdictPicture';

const NAMES: Record<Outlook, string> = { up: 'Good', side: 'Uncertain', down: 'Poor' };

const FORECAST_TIP =
  'How many of 51 ECMWF forecasts show less than 30% cloud here, up to about 15 days ahead';

/** The chance of a clear sky, or why it is not known; how it is counted waits behind the icon. */
function CloudLine({ children }: { children: string }) {
  return (
    <p className={styles.detail}>
      {children}
      <span className={styles.info}>
        <Term tip={FORECAST_TIP}>
          <IconInfo />
          <span className="visually-hidden">How this is counted</span>
        </Term>
      </span>
    </p>
  );
}

/** "Next good time Wed 23 Dec, 18:00": jumps there. `explained`: the verdict has its icon already. */
function NextGoodTime({ explained }: { explained: boolean }) {
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const weather = useWeatherNow();
  const { forecast } = weather;
  const { timeZone } = useMoonSky();
  const next = cachedNextGoodTime(observer, instant, refraction, forecast);
  if (!next) return <p className={styles.detail}>No good time in the next 30 days</p>;
  // No year: it is at most 30 days away.
  const { weekday, moment } = formatPillTime(next.time, timeZone);
  const when = `${weekday} ${moment}`;
  const clouds = forecast && cloudsAt(forecast, next.time);
  const sky = clouds ? clearSky(clouds) : unknownClouds(weather, next.time);
  return (
    <SoftSwap id={`${when} ${wording(sky)}`}>
      <p className={`${styles.detail} ${styles.later}`}>
        <span aria-hidden="true">Next good time</span>
        <button
          type="button"
          className={`${controls.primary} ${styles.next}`}
          aria-label={`Next good time ${when}`}
          onClick={() => useAppStore.getState().jumpTo(next.time)}
        >
          {when}
          <IconChevronRight />
        </button>
      </p>
      {explained ? <p className={styles.detail}>{sky}</p> : <CloudLine>{sky}</CloudLine>}
    </SoftSwap>
  );
}

function VerdictLine() {
  const { outlook, picture, headline, detail } = useVerdict();
  return (
    <>
      <span role="img" aria-label={NAMES[outlook]} className={styles.picture}>
        <SoftSwap id={`${outlook} ${picture.scene} ${picture.sky}`} picture>
          <VerdictPicture outlook={outlook} {...picture} />
        </SoftSwap>
      </span>
      <div className={styles.text} data-testid="verdict">
        <SoftHeight>
          <SoftSwap id={headline}>
            <p className={styles.headline}>{headline}</p>
          </SoftSwap>
          <SoftSwap id={wording(detail)}>
            {detail ? <CloudLine>{detail}</CloudLine> : null}
          </SoftSwap>
          <SoftSwap id={outlook === 'down' ? 'next' : ''}>
            {outlook === 'down' ? <NextGoodTime explained={detail !== null} /> : null}
          </SoftSwap>
        </SoftHeight>
      </div>
    </>
  );
}

/**
 * Is now a good time to see the Moon, clouds included, and if not, when? A picture and a short
 * headline for a glance, the reasons below.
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
    </section>
  );
}
