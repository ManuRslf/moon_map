import { useAppStore } from '../../app/store';
import { skyOf, type Sky } from '../../core/astro/sun';
import { instantToWallTime } from '../../core/time/zone';
import { formatClock, formatShortDate, formatUtcOffset } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';

const SKY_WORD: Record<Sky, string> = { day: 'Daylight', twilight: 'Twilight', night: 'Night' };

/** The moment: local time, its zone, UTC, and day or night (rows for the Moon panel's details). */
export function TimeDetails() {
  const instant = useAppStore((s) => s.instant);
  const { timeZone, sunAltitudeDeg } = useMoonSky();
  const offset = formatUtcOffset(instantToWallTime(instant, timeZone).offsetMinutes);
  const utc = instant.toISOString();
  return (
    <>
      <div>
        <dt>Local time</dt>
        <dd data-testid="local-time">
          {formatClock(instant, timeZone)}, {formatShortDate(instant, timeZone)}
        </dd>
      </div>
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
    </>
  );
}
