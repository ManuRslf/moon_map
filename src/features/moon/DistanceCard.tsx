import { useAppStore } from '../../app/store';
import { moonApparentDiameterDeg } from '../../core/astro/apparentSize';
import { Card } from '../shared/Card';
import { formatAngularSize, formatDistance } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import styles from './cards.module.css';

function DistanceDetails() {
  const units = useAppStore((s) => s.units);
  const { distanceKm } = useMoonSky().position;
  return (
    <dl className={styles.pairs}>
      <div>
        <dt>From you to the Moon’s centre</dt>
        <dd className={styles.value}>{formatDistance(distanceKm, units)}</dd>
      </div>
      <div>
        <dt>Apparent size</dt>
        <dd className={styles.secondary}>
          {formatAngularSize(moonApparentDiameterDeg(distanceKm))}
        </dd>
      </div>
    </dl>
  );
}

export function DistanceCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="distance-heading" heading="Distance and size" className={className}>
      <DistanceDetails />
    </Card>
  );
}
