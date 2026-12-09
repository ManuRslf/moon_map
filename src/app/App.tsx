import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MapPanel } from '../features/map2d/MapPanel';
import { MoonPanel } from '../features/moon/MoonPanel';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { LocationDetails } from '../features/place/LocationDetails';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconClose } from '../features/shared/icons';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { IconButton } from '../features/shared/Tip';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import { Timeline } from '../features/timeline/Timeline';
import { TimeDetails } from '../features/timeline/TimeDetails';
import { Verdict } from '../features/verdict/Verdict';
import styles from './App.module.css';
import { MoonBackdrop } from './MoonBackdrop';
import { MoonLight } from './MoonLight';
import { PlaceTimePanel } from './PlaceTimePanel';
import { PlaceTimeSheet } from './PlaceTimeSheet';
import { services } from './services';
import { SettingsMenu } from './SettingsMenu';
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

/** The map area; exposes the Place and time panel's width as --map-inset to everything over it. */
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

/** The place's and the moment's rows in the Moon panel's "More details". */
const DETAILS = (
  <>
    <LocationDetails />
    <TimeDetails />
  </>
);

/** Everything the Place and time panel (or the phone sheet) holds, in order of use. */
function PlaceAndTime({ timelineHost }: { timelineHost: HTMLElement }) {
  return (
    <>
      <div className={styles.place}>
        <PlaceSearch geocoder={services.geocoder} elevation={services.elevation} />
        <CoordinatesForm elevation={services.elevation} />
      </div>
      <DateTimePicker />
      <TimelineSection host={timelineHost} />
    </>
  );
}

/** The verdict line (unless hidden in the settings), then the Moon panel. */
function Results() {
  const showVerdict = useAppStore((s) => s.showVerdict);
  return (
    <section id="results" className={styles.panels} tabIndex={-1} aria-label="The Moon from here">
      {showVerdict ? <Verdict /> : null}
      <MoonPanel details={DETAILS} />
    </section>
  );
}

export function App() {
  useUrlSync();
  const tabletUp = useIsTabletUp();
  const timelineExpanded = useTimelineExpanded();
  // Place and time and the timeline each render once, into a node that moves between the places
  // that show them (panel or sheet; Place and time or the expanded panel): see useHostSlot.
  const [placeTimeHost] = useState(createHost(styles.placeTime));
  const [timelineHost] = useState(createHost(styles.timeline));

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
  }, []);

  return (
    <div className={styles.shell}>
      {createPortal(<PlaceAndTime timelineHost={timelineHost} />, placeTimeHost)}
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
          {tabletUp ? <PlaceTimePanel host={placeTimeHost} /> : null}
          <MapPanel elevation={services.elevation} />
          <SettingsMenu />
        </MapRegion>
        {timelineExpanded ? <TimelineDock host={timelineHost} /> : null}
        <Results />
      </main>
      {tabletUp ? null : <PlaceTimeSheet host={placeTimeHost} />}
    </div>
  );
}
