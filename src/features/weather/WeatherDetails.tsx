import type { ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import { CLEAR_BELOW } from '../../core/weather/clouds';
import {
  formatClock,
  formatPercent,
  formatRain,
  formatShortDate,
  formatVisibility,
} from '../shared/format';
import panelStyles from '../shared/Panel.module.css';
import { useTimeZone } from '../shared/useTimeZone';
import { useWeatherNow } from '../shared/useWeatherNow';
import styles from './WeatherDetails.module.css';

/** One figure the forecast may lack at this hour. */
const orDash = (value: number | null, format: (value: number) => string) =>
  value === null ? '–' : format(value);
const percent = (value: number | null) => orDash(value, (v) => `${v.toFixed(0)}%`);

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Forecast() {
  const { status, forecast, clouds, layers } = useWeatherNow();
  const units = useAppStore((s) => s.units);
  const timeZone = useTimeZone();
  if (status === 'loading') return <p className={panelStyles.note}>Checking the forecast…</p>;
  if (status === 'failed' || !forecast) {
    return <p className={panelStyles.error}>The forecast couldn’t load.</p>;
  }
  if (!clouds && !layers) return <p className={panelStyles.note}>No forecast available</p>;
  const when = (time: Date) => `${formatShortDate(time, timeZone)}, ${formatClock(time, timeZone)}`;
  const { runAt, layersRunAt } = forecast;
  return (
    <dl className={`${panelStyles.pairs} ${styles.rows}`}>
      <Row name="Chance of clear sky">
        {clouds
          ? `${formatPercent(clouds.clearChance, 0)} (under ${CLEAR_BELOW}% cloud)`
          : 'No forecast available'}
      </Row>
      {layers ? (
        <>
          <Row name="Low, mid, high cloud">
            {[layers.low, layers.mid, layers.high].map(percent).join(', ')}
          </Row>
          <Row name="Rain or snow">{orDash(layers.rainMm, (mm) => formatRain(mm, units))}</Row>
          <Row name="Visibility">
            {orDash(layers.visibilityM, (m) => formatVisibility(m, units))}
          </Row>
        </>
      ) : null}
      <Row name="Forecast">
        ECMWF, {forecast.members.length} runs started {when(runAt)}
        {layers && layersRunAt.getTime() !== runAt.getTime()
          ? `; layers, rain and visibility ${when(layersRunAt)}`
          : ''}
        . By <a href="https://open-meteo.com/">Open-Meteo.com</a>
      </Row>
    </dl>
  );
}

/** The forecast behind the verdict and the key's cloud line, with its model and run time. */
export function WeatherDetails() {
  return (
    <section aria-label="Weather">
      <Forecast />
    </section>
  );
}
