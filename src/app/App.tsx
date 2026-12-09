import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MapPanel } from '../features/map2d/MapPanel';
import { MoonPanel } from '../features/moon/MoonPanel';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { LocationPanel } from '../features/place/LocationPanel';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { About } from '../features/settings/About';
import { PanelToggles } from '../features/settings/PanelToggles';
import { ViewOptions } from '../features/settings/ViewOptions';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconClose } from '../features/shared/icons';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { IconButton } from '../features/shared/Tip';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import { Timeline } from '../features/timeline/Timeline';
import { TimePanel } from '../features/timeline/TimePanel';
import { VerdictPanel } from '../features/verdict/VerdictPanel';
import styles from './App.module.css';
import { MoonBackdrop } from './MoonBackdrop';
import { MoonLight } from './MoonLight';
import { services } from './services';
import { SettingsPanel } from './SettingsPanel';
import { SettingsSheet } from './SettingsSheet';
import { useAppStore } from './store';
import { TimelineDock, TimelineSection } from './TimelinePlacement';
import { useIsTabletUp } from './useIsTabletUp';
import { useTimelineExpanded } from './useTimelineExpanded';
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
      <IconButton label="Dismiss" onClick={() => useAppStore.getState().dismissNotices()}>
        <IconClose />
      </IconButton>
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

/** A node rendered into once by a portal, then moved between hosts (see useHostSlot). */
function createHost(className: string | undefined) {
  return () => {
    const host = document.createElement('div');
    host.className = className ?? '';
    return host;
  };
}

/** Everything the settings panel (or the phone sheet) holds, in order of use. */
function Settings({ timelineHost }: { timelineHost: HTMLElement }) {
  return (
    <>
      <div className={styles.place}>
        <PlaceSearch geocoder={services.geocoder} elevation={services.elevation} />
        <CoordinatesForm elevation={services.elevation} />
      </div>
      <DateTimePicker />
      <TimelineSection host={timelineHost} />
      <PanelToggles />
      <div className={styles.drawers}>
        <ViewOptions />
        <About />
      </div>
    </>
  );
}

export function App() {
  useUrlSync();
  const tabletUp = useIsTabletUp();
  const timelineExpanded = useTimelineExpanded();
  // The settings and the timeline each render once, into a node that moves between the places
  // that show them (panel or sheet; settings or the expanded panel): see useHostSlot.
  const [settingsHost] = useState(createHost(styles.settings));
  const [timelineHost] = useState(createHost(styles.timeline));

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
  }, []);

  return (
    <div className={styles.shell}>
      {createPortal(<Settings timelineHost={timelineHost} />, settingsHost)}
      {createPortal(
        <ComputeBoundary>
          <Timeline />
        </ComputeBoundary>,
        timelineHost,
      )}
      <ComputeBoundary fallback={null}>
        <MoonLight />
      </ComputeBoundary>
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
        {timelineExpanded ? <TimelineDock host={timelineHost} /> : null}
        <section
          id="results"
          className={styles.panels}
          tabIndex={-1}
          aria-label="The Moon from here"
        >
          <VerdictPanel className={styles.verdict} />
          <MoonPanel className={styles.moon} />
          <div className={styles.side}>
            <LocationPanel />
            <TimePanel />
          </div>
        </section>
      </main>
      {tabletUp ? null : <SettingsSheet host={settingsHost} />}
    </div>
  );
}
