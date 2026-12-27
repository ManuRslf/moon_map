import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { WeatherProvider } from '../../providers/weather/WeatherProvider';
import { dropLoadingPage } from './loadingPage';
import styles from './MapPanel.module.css';
import { MAP_UNAVAILABLE } from './mapStyle';

// MapLibre is ~450 kB gzipped with its worker: loaded on its own so the results never wait.
const MoonMap = lazy(() => import('./MoonMap').then((m) => ({ default: m.MoonMap })));

/** If the map chunk can't load (offline, stale deploy), say so; the rest of the app keeps working. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    dropLoadingPage();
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
}

export function MapPanel({ elevation, weather }: Props) {
  return (
    <section className={styles.panel} aria-label="Moon directions map">
      <div className={styles.frame}>
        <MapBoundary>
          {/* Meanwhile the page's own loading Moon (index.html) is in the middle of it. */}
          <Suspense fallback={null}>
            <MoonMap elevation={elevation} weather={weather} />
          </Suspense>
        </MapBoundary>
      </div>
    </section>
  );
}
