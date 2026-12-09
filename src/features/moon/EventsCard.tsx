import type { MoonEvent } from '../../core/astro/moonEvents';
import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';
import { EVENT_NAMES, formatAltitude, formatBearing, formatClock } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import styles from './cards.module.css';

const SWATCH: Record<MoonEvent['kind'], string | undefined> = {
  rise: styles.rise,
  transit: styles.transit,
  set: styles.set,
};

function eventDetail(event: MoonEvent): string {
  if (event.kind !== 'transit') return `toward ${formatBearing(event.azimuthDeg)}`;
  const below = event.altitudeDeg < 0 ? ', below the horizon' : '';
  return `at ${formatAltitude(event.altitudeDeg)}${below}`;
}

function EventsDetails() {
  const { timeZone, day } = useMoonSky();
  return (
    <>
      {day.status === 'normal' ? null : (
        <p className={cardStyles.empty} data-testid="all-day">
          {day.status === 'up-all-day'
            ? 'The Moon stays above the horizon all day.'
            : 'The Moon stays below the horizon all day.'}
        </p>
      )}
      {day.events.length > 0 ? (
        <ol className={styles.events}>
          {day.events.map((event) => (
            <li key={`${event.kind}-${event.time.getTime()}`} className={SWATCH[event.kind]}>
              <span className={styles.eventName}>{EVENT_NAMES[event.kind]}</span>
              <time className={styles.secondary} dateTime={event.time.toISOString()}>
                {formatClock(event.time, timeZone)}
              </time>
              <span className={cardStyles.note}>{eventDetail(event)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {day.events.some((e) => e.kind === 'transit') ? null : (
        <p className={cardStyles.note}>
          No transit on this date: the Moon crosses the meridian about 50 minutes later each day, so
          now and then a date has none.
        </p>
      )}
      <p className={cardStyles.note}>
        That day, local time in {timeZone}. Rise and set: top edge of the Moon on a sea-level
        horizon, standard refraction.
      </p>
    </>
  );
}

export function EventsCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="events-heading" heading="Rise, transit and set" className={className}>
      <EventsDetails />
    </Card>
  );
}
