import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MapPanel } from '../features/map2d/MapPanel';
import { DistanceCard } from '../features/moon/DistanceCard';
import { EventsCard } from '../features/moon/EventsCard';
import { PhaseCard } from '../features/moon/PhaseCard';
import { PositionCard } from '../features/moon/PositionCard';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { ViewOptions } from '../features/settings/ViewOptions';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import { TimelineCard } from '../features/timeline/TimelineCard';
import { WeatherCard } from '../features/weather/WeatherCard';
import styles from './App.module.css';
import { MoonBackdrop } from './MoonBackdrop';
import { services } from './services';
import { SettingsPanel } from './SettingsPanel';
import { SettingsSheet } from './SettingsSheet';
import { useAppStore } from './store';
import { useIsTabletUp } from './useIsTabletUp';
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

/** The map area; exposes the settings panel's width as --map-inset to everything over the map. */
function MapRegion({ children }: { children: ReactNode }) {
  const inset = useAppStore((s) => s.mapInsetLeft);
  return (
    <div className={styles.mapRegion} style={{ '--map-inset': `${inset}px` } as CSSProperties}>
      {children}
    </div>
  );
}

const settings = (
  <>
    <PlaceSearch geocoder={services.geocoder} elevation={services.elevation} />
    <CoordinatesForm elevation={services.elevation} />
    <DateTimePicker />
    <ViewOptions />
    <p className={styles.credit}>Moon image: NASA’s Scientific Visualization Studio.</p>
  </>
);

function createSettingsHost(): HTMLDivElement {
  const host = document.createElement('div');
  host.className = styles.settings ?? '';
  return host;
}

export function App() {
  useUrlSync();
  const tabletUp = useIsTabletUp();
  // The settings render once, here, into a node the panel or the sheet hosts: see useSettingsSlot.
  const [settingsHost] = useState(createSettingsHost);

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
  }, []);

  return (
    <div className={styles.shell}>
      {createPortal(settings, settingsHost)}
      <MoonBackdrop />
      <a href="#results" className="skip-link">
        Skip to results
      </a>
      <h1 className="visually-hidden">Moon Map: where the Moon is, for any place and moment</h1>
      <main className={styles.main}>
        <MapRegion>
          <Notices />
          {tabletUp ? <SettingsPanel host={settingsHost} /> : null}
          <MapPanel elevation={services.elevation} />
        </MapRegion>
        <section
          id="results"
          className={styles.cards}
          tabIndex={-1}
          aria-label="The Moon from here"
        >
          <PositionCard className={styles.position} />
          <PhaseCard className={styles.phase} />
          <EventsCard className={styles.events} />
          <DistanceCard className={styles.distance} />
          <WeatherCard className={styles.weather} />
          <TimelineCard className={styles.timeline} />
        </section>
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
          <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). Moon image:{' '}
          <a href="https://svs.gsfc.nasa.gov/5587">NASA’s Scientific Visualization Studio</a>.
        </p>
      </footer>
      {tabletUp ? null : <SettingsSheet host={settingsHost} />}
    </div>
  );
}
