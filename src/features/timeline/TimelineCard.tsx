import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';

/** Empty state until the time slider (M3) and the forecast (M4) exist. */
export function TimelineCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="timeline-heading" heading="Timeline" className={className}>
      <p className={cardStyles.empty}>Not built yet.</p>
      <p className={cardStyles.note}>
        Coming next: the Moon’s altitude against cloud cover, with a time slider.
      </p>
    </Card>
  );
}
