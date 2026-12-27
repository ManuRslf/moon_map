import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { AlpsAlignments } from '../features/alps/AlpsAlignments';
import { MapPanel } from '../features/map2d/MapPanel';
import { PlaceCard } from '../features/place/PlaceCard';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconClose } from '../features/shared/icons';
import { lookUpElevation } from '../features/shared/lookUpElevation';
import { IconButton } from '../features/shared/Tip';
import styles from './App.module.css';
import { Backdrop } from './Backdrop';
import { CARD_IDS, closePlace, openInfo } from './cards';
import { MoonCard } from './MoonCard';
import { MoonLight } from './MoonLight';
import { MoreInfo } from './MoreInfo';
import { PlacePill } from './PlacePill';
import { PlaceSlot } from './PlaceSlot';
import { Weather } from '../features/weather/Weather';
import { services } from './services';
import { SettingsMenu } from './SettingsMenu';
import { selectMapInsets, selectMapPadding, useAppStore } from './store';
import { TimeBar } from './TimeBar';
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
 * The whole screen: the map, and over it everything else. Says how far in from the edges what is
 * written on the map has to stay: --map-inset-right and --map-inset-bottom clear of the open card
 * (the credits), --map-pad-bottom also above the date and time (messages).
 */
function MapRegion({ children }: { children: ReactNode }) {
  const right = useAppStore((s) => selectMapInsets(s).right);
  const bottom = useAppStore((s) => selectMapInsets(s).bottom);
  const pad = useAppStore((s) => selectMapPadding(s).bottom);
  const style = {
    '--map-inset-right': `${String(right)}px`,
    '--map-inset-bottom': `${String(bottom)}px`,
    '--map-pad-bottom': `${String(pad)}px`,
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
        href={`#${CARD_IDS.info.card}`}
        className="skip-link"
        onClick={(e) => {
          // Straight to the card, shown first: a jump would leave a step in the browser's history.
          e.preventDefault();
          openInfo();
        }}
      >
        Skip to the Moon
      </a>
      <h1 className="visually-hidden">Moon Map: where the Moon is, for any place and moment</h1>
      <main>
        {/* The map paints below everything over it (z-index) but comes last in the tab order:
            the place, the date and time and "More info" first, then the map's own stops. */}
        <MapRegion>
          <Backdrop />
          <div className={styles.overlay}>
            <PlacePill className={styles.pill} />
            <PlaceSlot className={styles.placeSlot}>
              <PlaceCard
                geocoder={services.geocoder}
                elevation={services.elevation}
                onClose={closePlace}
              />
            </PlaceSlot>
            <Notices className={styles.noticesSlot} />
          </div>
          <TimeBar />
          <MoreInfo />
          <MoonCard className={styles.infoSlot} />
          <SettingsMenu />
          <MapPanel elevation={services.elevation} weather={services.weather} />
        </MapRegion>
      </main>
    </>
  );
}
