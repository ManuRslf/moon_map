import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { AlpsAlignments } from '../features/alps/AlpsAlignments';
import { MapPanel } from '../features/map2d/MapPanel';
import { CoordinatesForm } from '../features/place/CoordinatesForm';
import { PlaceSearch } from '../features/place/PlaceSearch';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconClose } from '../features/shared/icons';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { IconButton } from '../features/shared/Tip';
import { DateTimePicker } from '../features/timeline/DateTimePicker';
import { Timeline } from '../features/timeline/Timeline';
import styles from './App.module.css';
import { MoonCard } from './MoonCard';
import { showMoonCard } from './moonCardFocus';
import { MoonLight } from './MoonLight';
import { MoreInfo } from './MoreInfo';
import { MOON_CARD_ID } from './panels';
import { PillPanel, Scrim } from './PillPanel';
import { Weather } from '../features/weather/Weather';
import { services } from './services';
import { SettingsMenu } from './SettingsMenu';
import { selectMapPadding, useAppStore } from './store';
import { TopBar } from './TopBar';
import { useBackCloses } from './useBackCloses';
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

export function App() {
  useUrlSync();
  useBackCloses();

  useEffect(() => {
    // A shared link with coordinates but no elevation: look it up once on load.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(services.elevation);
  }, []);

  return (
    <>
      <ComputeBoundary fallback={null}>
        <MoonLight />
      </ComputeBoundary>
      <AlpsAlignments terrain={services.terrain} />
      <Weather weather={services.weather} />
      <a
        href={`#${MOON_CARD_ID}`}
        className="skip-link"
        onClick={(e) => {
          // Straight to the card, shown first: a jump would leave a step in the browser's history.
          e.preventDefault();
          showMoonCard();
        }}
      >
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
              {/* First what a finger looks for: the slider, in view without scrolling. */}
              <div role="group" className={styles.timeline} aria-label="Timeline">
                <ComputeBoundary>
                  <Timeline />
                </ComputeBoundary>
              </div>
              <DateTimePicker />
            </PillPanel>
          </div>
          <SettingsMenu />
          <MapPanel elevation={services.elevation} weather={services.weather} />
        </MapRegion>
      </main>
    </>
  );
}
