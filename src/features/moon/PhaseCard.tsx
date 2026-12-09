import { useAppStore } from '../../app/store';
import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';
import { formatDegrees, formatPercent, phaseLabel } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';
import styles from './cards.module.css';

function PhaseDetails() {
  const southern = useAppStore((s) => s.observer.latitude < 0);
  const { illuminatedFraction, waxing, phaseName, phaseAngleDeg } = useMoonSky().illumination;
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
        <p className={styles.value}>{lit} lit</p>
        <p className={styles.secondary}>{phase}</p>
        <p className={cardStyles.note}>Phase angle {formatDegrees(phaseAngleDeg)}</p>
      </div>
    </div>
  );
}

export function PhaseCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="phase-heading" heading="Phase" className={className}>
      <PhaseDetails />
    </Card>
  );
}
