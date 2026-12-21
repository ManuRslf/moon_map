import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { AlpsAlignments } from '../features/alps/AlpsAlignments';
import { MapPanel } from '../features/map2d/MapPanel';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import controls from '../features/shared/controls.module.css';
import { IconClose } from '../features/shared/icons';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { IconButton } from '../features/shared/Tip';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import { Timeline } from '../features/timeline/Timeline';
import { View3dPanel } from '../features/view3d/View3dPanel';
import styles from './App.module.css';
import { MoonCard } from './MoonCard';
import { MoonLight } from './MoonLight';
import { MoreInfo } from './MoreInfo';
import { PillPanel, Scrim } from './PillPanel';
import { Weather } from '../features/weather/Weather';
import { services } from './services';
import { SettingsMenu } from './SettingsMenu';
import { selectMapPadding, useAppStore } from './store';
import { TopBar } from './TopBar';
import { useUrlSync } from './useUrlSync';
import { MAP_REGION_ID } from './useMapCover';

function Notices({ className }: { className?: string | undefined }) {
  const notices = useAppStore((s) => s.notices);
  if (notices.length === 0) return null;
  return (
    <div className={className ? `${styles.notices} ${className}` : styles.notices} role="status">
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

/**
 * The whole screen: the map, and over it everything else. Exposes the map's left and bottom
 * padding (what the cards and panels cover) as --map-inset and --map-inset-bottom, for the
 * messages and credits drawn on the map.
 */
function MapRegion({ children }: { children: ReactNode }) {
  const left = useAppStore((s) => selectMapPadding(s).left);
  const bottom = useAppStore((s) => selectMapPadding(s).bottom);
  const style = {
    '--map-inset': `${String(left)}px`,
    '--map-inset-bottom': `${String(bottom)}px`,
  } as CSSProperties;
  return (
    <div id={MAP_REGION_ID} className={styles.mapRegion} style={style}>
      {children}
    </div>
  );
}

/**
 * An open pill panel hides the Moon card, and on a phone it waits behind "More info": show it now,
 * before the browser jumps to the card, so the jump (and focus) can land on it.
 */
function revealMoonCard() {
  flushSync(() => {
    useAppStore.getState().setOpenPanel(null);
    useAppStore.getState().setMoonInfoOpen(true);
  });
}

export function App() {
  useUrlSync();
  const view = useAppStore((s) => s.view);
  const { scene3d } = services;

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
    // A link to the 3D view, in a build that has none: the map, and a link that says so.
    if (!services.scene3d && useAppStore.getState().view === '3d') {
      useAppStore.getState().setView('2d');
    }
  }, []);

  return (
    <>
      <ComputeBoundary fallback={null}>
        <MoonLight />
      </ComputeBoundary>
      <AlpsAlignments terrain={services.terrain} />
      <Weather weather={services.weather} />
      <a href="#moon-card" className="skip-link" onClick={revealMoonCard}>
        Skip to the Moon
      </a>
      <h1 className="visually-hidden">Moon Map: where the Moon is, for any place and moment</h1>
      <main>
        {/* The map paints below everything over it (z-index) but comes last in the tab order:
            the pills, the verdict, the card and the gear first, then the map's own stops. */}
        <MapRegion>
          <Scrim />
          <div className={styles.overlay}>
            <TopBar className={styles.bar} />
            <Notices className={styles.noticesSlot} />
            <MoonCard className={styles.cardSlot} />
            <MoreInfo />
            <PillPanel panel="place" className={styles.placeSlot}>
              <div className={styles.place}>
                <PlaceSearch geocoder={services.geocoder} elevation={services.elevation} />
                <CoordinatesForm elevation={services.elevation} />
              </div>
            </PillPanel>
            <PillPanel panel="time" className={styles.timeSlot}>
              <DateTimePicker />
              <div role="group" className={styles.timeline} aria-labelledby="timeline-heading">
                <h3 id="timeline-heading" className={controls.groupTitle}>
                  Timeline
                </h3>
                <ComputeBoundary>
                  <Timeline />
                </ComputeBoundary>
              </div>
            </PillPanel>
          </div>
          <SettingsMenu />
          {view === '3d' && scene3d ? (
            <View3dPanel sources={scene3d} />
          ) : (
            <MapPanel
              elevation={services.elevation}
              weather={services.weather}
              can3d={scene3d !== null}
            />
          )}
        </MapRegion>
      </main>
    </>
  );
}
