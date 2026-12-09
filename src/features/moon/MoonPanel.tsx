import type { ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import { moonApparentDiameterDeg } from '../../core/astro/apparentSize';
import type { MoonEvent } from '../../core/astro/moonEvents';
import { compassPoint } from '../../core/geo/compass';
import {
  EVENT_NAMES,
  formatAltitude,
  formatAngularSize,
  formatBearing,
  formatClock,
  formatCoordinates,
  formatDec,
  formatDegrees,
  formatDistance,
  formatPercent,
  formatRa,
  phaseLabel,
} from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { Panel } from '../shared/Panel';
import panelStyles from '../shared/Panel.module.css';
import { PhaseDisk } from '../shared/PhaseDisk';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';
import styles from './cards.module.css';
import { SkyDial } from './SkyDial';

/** Each event's colour bar: the same colour as its line on the map and its dot on the chart. */
const SWATCH: Record<MoonEvent['kind'], string | undefined> = {
  rise: styles.rise,
  transit: styles.transit,
  set: styles.set,
};

const EVENT_TERMS: Record<MoonEvent['kind'], string> = {
  rise: TERMS.rise,
  transit: TERMS.transit,
  set: TERMS.set,
};

function eventDetail(event: MoonEvent): string {
  if (event.kind !== 'transit') return `toward ${formatBearing(event.azimuthDeg)}`;
  const below = event.altitudeDeg < 0 ? ', below the horizon' : '';
  return `at ${formatAltitude(event.altitudeDeg)}${below}`;
}

function Position() {
  const { position, day, dayPath } = useMoonSky();
  const { altitudeDeg, azimuthDeg } = position;
  const above = altitudeDeg > 0;
  return (
    <div className={styles.where}>
      <div className={styles.readout}>
        <dl className={styles.position}>
          <div>
            <dt>
              <Term tip={TERMS.altitude}>Altitude</Term>
            </dt>
            <dd data-testid="altitude">{formatAltitude(altitudeDeg)}</dd>
          </div>
          <div>
            <dt>
              <Term tip={TERMS.azimuth}>Azimuth</Term>
            </dt>
            <dd data-testid="azimuth">
              {formatDegrees(azimuthDeg)}{' '}
              <span className={styles.compass}>{compassPoint(azimuthDeg)}</span>
            </dd>
          </div>
        </dl>
        <SkyDial
          altitudeDeg={altitudeDeg}
          azimuthDeg={azimuthDeg}
          events={day.events}
          path={dayPath}
        />
      </div>
      <p className={above ? panelStyles.bar : panelStyles.barOff} data-testid="horizon-state">
        {above ? 'Above the horizon' : 'Below the horizon'}
      </p>
    </div>
  );
}

function Phase() {
  const southern = useAppStore((s) => s.observer.latitude < 0);
  const { illuminatedFraction, waxing, phaseName } = useMoonSky().illumination;
  const phase = phaseLabel(phaseName);
  const lit = formatPercent(illuminatedFraction);
  return (
    <div className={styles.phase}>
      <div className={styles.disk}>
        <PhaseDisk
          illuminatedFraction={illuminatedFraction}
          waxing={waxing}
          southernHemisphere={southern}
          label={`${phase}, ${lit} lit`}
        />
      </div>
      <div>
        <p className={styles.value}>
          {lit} <Term tip={TERMS.lit}>lit</Term>
        </p>
        <p className={styles.secondary}>{phase}</p>
      </div>
    </div>
  );
}

function Events() {
  const { timeZone, day } = useMoonSky();
  return (
    <div className={styles.eventsBlock}>
      {day.status === 'normal' ? null : (
        <p className={styles.allDay} data-testid="all-day">
          {day.status === 'up-all-day' ? 'Up all day' : 'Below the horizon all day'}
        </p>
      )}
      {day.events.length > 0 ? (
        <ol className={styles.events} aria-label="Rise, transit and set that day">
          {day.events.map((event) => (
            <li key={`${event.kind}-${event.time.getTime()}`} className={SWATCH[event.kind]}>
              <span className={styles.eventName}>
                <Term tip={EVENT_TERMS[event.kind]}>{EVENT_NAMES[event.kind]}</Term>
              </span>
              <time className={styles.secondary} dateTime={event.time.toISOString()}>
                {formatClock(event.time, timeZone)}
              </time>
              <span className={panelStyles.note}>{eventDetail(event)}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function Distance() {
  const units = useAppStore((s) => s.units);
  const { distanceKm } = useMoonSky().position;
  return (
    <dl className={`${panelStyles.pairs} ${styles.distance}`}>
      <div>
        <dt>
          <Term tip={TERMS.distance}>Distance</Term>
        </dt>
        <dd className={styles.secondary} data-testid="distance">
          {formatDistance(distanceKm, units)}
        </dd>
      </div>
      <div>
        <dt>
          <Term tip={TERMS.apparentSize}>Apparent size</Term>
        </dt>
        <dd className={styles.secondary}>
          {formatAngularSize(moonApparentDiameterDeg(distanceKm))}
        </dd>
      </div>
    </dl>
  );
}

/** The Moon's coordinates, then the place's and the moment's rows (`rows`, from the app). */
function MoreDetails({ rows }: { rows: ReactNode }) {
  const { position, illumination } = useMoonSky();
  return (
    <details className={styles.more}>
      <summary>More details</summary>
      <dl className={`${panelStyles.pairs} ${styles.details}`}>
        <div>
          <dt>
            <Term tip={TERMS.raDec}>Right ascension, declination</Term>
          </dt>
          <dd>
            {formatRa(position.raHours)}, {formatDec(position.decDeg)}
          </dd>
        </div>
        <div>
          <dt>
            <Term tip={TERMS.phaseAngle}>Phase angle</Term>
          </dt>
          <dd>{formatDegrees(illumination.phaseAngleDeg)}</dd>
        </div>
        {rows}
      </dl>
    </details>
  );
}

function MoonSummary() {
  const { altitudeDeg, azimuthDeg } = useMoonSky().position;
  return (
    <>
      {formatAltitude(altitudeDeg)}, {formatBearing(azimuthDeg)}
    </>
  );
}

/** "Moon over Paris": the one place the page names where it is. */
function MoonTitle() {
  const placeName = useAppStore((s) => s.placeName);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <>
      Moon over{' '}
      <span data-testid="place-name">{placeName ?? formatCoordinates(latitude, longitude)}</span>
    </>
  );
}

/**
 * Where the Moon is, how lit, when it rises and sets, how far: the app's main answer. `details`
 * are more rows for "More details" (the place and the moment, composed by the app).
 */
export function MoonPanel({
  className,
  details,
}: {
  className?: string | undefined;
  details: ReactNode;
}) {
  return (
    <Panel id="moon" title={<MoonTitle />} summary={<MoonSummary />} className={className}>
      <div className={styles.grid}>
        <Position />
        <Phase />
        <Distance />
        <Events />
      </div>
      <MoreDetails rows={details} />
    </Panel>
  );
}
