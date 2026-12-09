import { useAppStore } from '../../app/store';
import { skyOf, type Sky } from '../../core/astro/sun';
import { instantToWallTime } from '../../core/time/zone';
import { formatClock, formatLocalDate, formatShortDate, formatUtcOffset } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { Panel } from '../shared/Panel';
import panelStyles from '../shared/Panel.module.css';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';
import { useTimeZone } from '../shared/useTimeZone';
import styles from './TimePanel.module.css';

const SKY_WORD: Record<Sky, string> = { day: 'Daylight', twilight: 'Twilight', night: 'Night' };

function Details() {
  const instant = useAppStore((s) => s.instant);
  const { timeZone, sunAltitudeDeg } = useMoonSky();
  const offset = formatUtcOffset(instantToWallTime(instant, timeZone).offsetMinutes);
  const utc = instant.toISOString();
  return (
    <>
      <p className={styles.clock}>
        <span className={styles.time}>{formatClock(instant, timeZone)}</span>
        <span className={styles.date}>{formatLocalDate(instant, timeZone)}</span>
      </p>
      <dl className={panelStyles.pairs}>
        <div>
          <dt>
            <Term tip={TERMS.timeZone}>Time zone</Term>
          </dt>
          <dd data-testid="time-zone">
            {timeZone} ({offset})
          </dd>
        </div>
        <div>
          <dt>
            <Term tip={TERMS.utc}>UTC</Term>
          </dt>
          <dd data-testid="utc">
            {utc.slice(0, 10)} {utc.slice(11, 16)}
          </dd>
        </div>
        <div>
          <dt>
            <Term tip={TERMS.sky}>Sky</Term>
          </dt>
          <dd data-testid="sky">{SKY_WORD[skyOf(sunAltitudeDeg)]}</dd>
        </div>
      </dl>
    </>
  );
}

function TimeSummary() {
  const instant = useAppStore((s) => s.instant);
  const timeZone = useTimeZone();
  return (
    <>
      {formatClock(instant, timeZone)}, {formatShortDate(instant, timeZone)}
    </>
  );
}

/** Everything about the moment: local time, its zone, UTC, and whether it is day or night. */
export function TimePanel() {
  return (
    <Panel id="time" summary={<TimeSummary />}>
      <Details />
    </Panel>
  );
}
