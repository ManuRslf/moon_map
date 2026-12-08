import { useMemo } from 'react';
import { useAppStore } from '../../app/store';
import { moonPosition } from '../../core/astro/moon';
import { moonEventsBetween, type MoonEvent } from '../../core/astro/moonEvents';
import { moonIllumination } from '../../core/astro/phase';
import { compassPoint } from '../../core/geo/compass';
import { localDayBounds } from '../../core/time/zone';
import {
  formatAltitude,
  formatClock,
  formatDec,
  formatDegrees,
  formatDistanceKm,
  formatLocalDate,
  formatPercent,
  formatRa,
  phaseLabel,
} from '../shared/format';
import { useTimeZone } from '../shared/useTimeZone';
import styles from './MoonResults.module.css';
import { PhaseDisk } from './PhaseDisk';

const EVENT_NAMES: Record<MoonEvent['kind'], string> = {
  rise: 'Moonrise',
  transit: 'Highest (transit)',
  set: 'Moonset',
};

function eventDetail(event: MoonEvent): string {
  if (event.kind === 'transit') {
    const below = event.altitudeDeg < 0 ? ', below the horizon' : '';
    return `altitude ${formatAltitude(event.altitudeDeg)}${below}`;
  }
  return `azimuth ${formatDegrees(event.azimuthDeg)} ${compassPoint(event.azimuthDeg)}`;
}

export function MoonResults() {
  // The store replaces `observer` / `instant` only when they change: stable references.
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const placeName = useAppStore((s) => s.placeName);
  const elevationKnown = useAppStore((s) => s.elevationKnown);
  const timeZone = useTimeZone();
  const { latitude, longitude, elevationM } = observer;

  // Position and illumination are cheap (tens of µs); the day's events are ~0.5–1 ms of searches
  // and only depend on which local day it is, so they are memoised on the day bounds.
  const position = moonPosition(observer, instant, { refraction });
  const illumination = moonIllumination(observer, instant);
  const { start, end } = localDayBounds(instant, timeZone);
  const [startMs, endMs] = [start.getTime(), end.getTime()];
  const day = useMemo(
    () => moonEventsBetween(observer, new Date(startMs), new Date(endMs), { refraction }),
    [observer, startMs, endMs, refraction],
  );

  const above = position.altitudeDeg > 0;
  const phase = phaseLabel(illumination.phaseName);
  const lit = formatPercent(illumination.illuminatedFraction);

  return (
    <article className={styles.panel} aria-labelledby="moon-heading">
      <header className={styles.header}>
        <h2 id="moon-heading" className={styles.place}>
          {placeName ?? `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`}
        </h2>
        <p className={styles.when}>
          {formatLocalDate(instant, timeZone)} at {formatClock(instant, timeZone)}
        </p>
      </header>

      <div className={styles.hero}>
        <PhaseDisk
          illuminatedFraction={illumination.illuminatedFraction}
          waxing={illumination.waxing}
          southernHemisphere={latitude < 0}
          label={`${phase}, ${lit} lit`}
        />
        <dl className={styles.primary}>
          <div>
            <dt>Azimuth</dt>
            <dd data-testid="azimuth">
              {formatDegrees(position.azimuthDeg)}{' '}
              <span className={styles.compass}>{compassPoint(position.azimuthDeg)}</span>
            </dd>
          </div>
          <div>
            <dt>Altitude</dt>
            <dd data-testid="altitude">{formatAltitude(position.altitudeDeg)}</dd>
          </div>
        </dl>
      </div>

      <p className={above ? styles.visible : styles.hidden} data-testid="horizon-state">
        {above ? 'The Moon is above the horizon.' : 'The Moon is below the horizon.'} {phase}, {lit}{' '}
        lit.
      </p>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          role="switch"
          name="refraction"
          checked={refraction}
          onChange={(e) => useAppStore.getState().setRefraction(e.target.checked)}
        />
        Include atmospheric refraction
      </label>

      <section aria-labelledby="events-heading" className={styles.section}>
        <h3 id="events-heading">Rise, transit and set that day</h3>
        {day.status === 'normal' ? null : (
          <p data-testid="all-day">
            {day.status === 'up-all-day'
              ? 'The Moon stays above the horizon all day.'
              : 'The Moon stays below the horizon all day.'}
          </p>
        )}
        {day.events.length > 0 ? (
          <ol className={styles.events}>
            {day.events.map((event) => (
              <li key={`${event.kind}-${event.time.getTime()}`}>
                <span className={styles.eventName}>{EVENT_NAMES[event.kind]}</span>
                <time className={styles.eventTime} dateTime={event.time.toISOString()}>
                  {formatClock(event.time, timeZone)}
                </time>
                <span className={styles.eventDetail}>{eventDetail(event)}</span>
              </li>
            ))}
          </ol>
        ) : null}
        {day.events.some((e) => e.kind === 'transit') ? null : (
          <p className={styles.footnote}>
            No transit on this date: the Moon crosses the meridian about 50 minutes later each day,
            so now and then a date has none.
          </p>
        )}
      </section>

      <section aria-labelledby="details-heading" className={styles.section}>
        <h3 id="details-heading">Details</h3>
        <dl className={styles.details}>
          <div>
            <dt>Distance from you</dt>
            <dd>{formatDistanceKm(position.distanceKm)}</dd>
          </div>
          <div>
            <dt>Right ascension</dt>
            <dd>{formatRa(position.raHours)}</dd>
          </div>
          <div>
            <dt>Declination</dt>
            <dd>{formatDec(position.decDeg)}</dd>
          </div>
          <div>
            <dt>Phase angle</dt>
            <dd>{formatDegrees(illumination.phaseAngleDeg)}</dd>
          </div>
        </dl>
        <p className={styles.footnote}>
          {elevationKnown
            ? `Seen from ${elevationM} m above sea level.`
            : 'Ground elevation not known yet: computed for sea level.'}{' '}
          Position is topocentric (corrected for your place on Earth)
          {refraction ? ' and includes refraction' : ', without refraction'}. Rise and set: top edge
          of the Moon on a sea-level horizon, standard refraction.
        </p>
      </section>
    </article>
  );
}
