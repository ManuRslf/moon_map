import { useAppStore } from '../../app/store';
import { compassPoint } from '../../core/geo/compass';
import { instantToWallTime } from '../../core/time/zone';
import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';
import {
  formatAltitude,
  formatClock,
  formatDec,
  formatDegrees,
  formatElevation,
  formatLocalDate,
  formatRa,
  formatUtcOffset,
} from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import styles from './cards.module.css';
import { SkyDial } from './SkyDial';

function PositionDetails() {
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const elevationM = useAppStore((s) => s.observer.elevationM);
  const elevationKnown = useAppStore((s) => s.elevationKnown);
  const units = useAppStore((s) => s.units);
  const { timeZone, position, day, dayPath } = useMoonSky();
  const { altitudeDeg, azimuthDeg } = position;
  const above = altitudeDeg > 0;
  const offset = formatUtcOffset(instantToWallTime(instant, timeZone).offsetMinutes);

  return (
    <>
      <p className={cardStyles.note}>
        {formatLocalDate(instant, timeZone)} at {formatClock(instant, timeZone)}, local time in{' '}
        {timeZone} ({offset})
      </p>
      <div className={styles.readout}>
        <dl className={styles.position}>
          <div>
            <dt>Altitude</dt>
            <dd data-testid="altitude">{formatAltitude(altitudeDeg)}</dd>
          </div>
          <div>
            <dt>Azimuth</dt>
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
      <p className={above ? styles.up : styles.down} data-testid="horizon-state">
        {above ? 'The Moon is above the horizon.' : 'The Moon is below the horizon.'}
      </p>
      <p className={cardStyles.note}>
        Right ascension {formatRa(position.raHours)}, declination {formatDec(position.decDeg)}.
      </p>
      <p className={cardStyles.note}>
        {!elevationKnown
          ? 'Ground elevation not known yet: computed for sea level'
          : elevationM < 0
            ? `Seen from ${formatElevation(-elevationM, units)} below sea level`
            : `Seen from ${formatElevation(elevationM, units)} above sea level`}
        , corrected for your place on Earth
        {refraction ? ', with refraction' : ', without refraction'}.
      </p>
    </>
  );
}

/** Where the Moon is now and whether it's up: the app's main answer. */
export function PositionCard({ className }: { className?: string | undefined }) {
  const placeName = useAppStore((s) => s.placeName);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <Card
      headingId="moon-heading"
      heading={placeName ?? `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`}
      className={className}
    >
      <PositionDetails />
    </Card>
  );
}
