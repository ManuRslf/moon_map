import { Card } from '../shared/Card';
import cardStyles from '../shared/Card.module.css';

/** Empty state until the forecast milestone (M4) connects Open-Meteo's ensemble forecasts. */
export function WeatherCard({ className }: { className?: string | undefined }) {
  return (
    <Card headingId="weather-heading" heading="Weather" className={className}>
      <p className={cardStyles.empty}>Not connected yet.</p>
      <p className={cardStyles.note}>
        Coming next: the chance of a clear sky, and cloud cover with its uncertainty.
      </p>
    </Card>
  );
}
