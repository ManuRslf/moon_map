import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import styles from '../shared/viewPanel.module.css';
import { MAP_UNAVAILABLE } from './mapStyle';

// MapLibre is ~450 kB gzipped with its worker: loaded on its own so the results never wait.
const MoonMap = lazy(() => import('./MoonMap').then((m) => ({ default: m.MoonMap })));

/** If the map chunk can't load (offline, stale deploy), say so; the rest of the app keeps working. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? (
      <p className={styles.message} role="status">
        {MAP_UNAVAILABLE}
      </p>
    ) : (
      this.props.children
    );
  }
}

interface Props {
  elevation: ElevationProvider;
  weather: WeatherProvider;
  /** This build has the 3D view: the map shows its button. */
  can3d: boolean;
}

export function MapPanel({ elevation, weather, can3d }: Props) {
  return (
    <section className={styles.panel} aria-label="Moon directions map">
      <div className={styles.frame}>
        <MapBoundary>
          <Suspense fallback={<p className={styles.message}>Loading map…</p>}>
            <MoonMap elevation={elevation} weather={weather} can3d={can3d} />
          </Suspense>
        </MapBoundary>
      </div>
    </section>
  );
}
