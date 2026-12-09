import { useEffect } from 'react';
import { MapPanel } from '../features/map2d/MapPanel';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { MoonResults } from '../features/moon/MoonResults';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import styles from './App.module.css';
import { services } from './services';
import { useAppStore } from './store';
import { useUrlSync } from './useUrlSync';

function Notices() {
  const notices = useAppStore((s) => s.notices);
  if (notices.length === 0) return null;
  return (
    <div className={styles.notices} role="status">
      <div>
        {notices.map((notice) => (
          <p key={notice} className={styles.notice}>
            {notice}
          </p>
        ))}
      </div>
      <button
        type="button"
        className={styles.dismiss}
        onClick={() => useAppStore.getState().dismissNotices()}
      >
        Dismiss
      </button>
    </div>
  );
}

export function App() {
  useUrlSync();

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
  }, []);

  return (
    <div className={styles.shell}>
      <a href="#results" className="skip-link">
        Skip to results
      </a>
      <header className={styles.header}>
        <h1 className={styles.brand}>Moon Map</h1>
        <p className={styles.tagline}>Where the Moon is, for any place and moment.</p>
      </header>
      <Notices />
      <main className={styles.main}>
        <section className={styles.controls} aria-label="Place and time">
          <PlaceSearch geocoder={services.geocoder} elevation={services.elevation} />
          <CoordinatesForm elevation={services.elevation} />
          <DateTimePicker />
        </section>
        <div className={styles.view}>
          <MapPanel elevation={services.elevation} />
          <section id="results" className={styles.results} tabIndex={-1}>
            <MoonResults />
          </section>
        </div>
      </main>
      <footer className={styles.footer}>
        <p>
          Moon positions computed in your browser with{' '}
          <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a>, checked against
          JPL Horizons. Place search by <a href="https://photon.komoot.io/">Photon</a>, data ©{' '}
          <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Map:{' '}
          <a href="https://openfreemap.org/">OpenFreeMap</a>,{' '}
          <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, rendered with{' '}
          <a href="https://maplibre.org/">MapLibre</a>. Elevation: Copernicus DEM GLO-90 via{' '}
          <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).
        </p>
      </footer>
    </div>
  );
}
