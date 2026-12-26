import { MapKey } from '../features/map2d/MapKey';
import { MoonDetails } from '../features/moon/MoonDetails';
import { MoonGlance } from '../features/moon/MoonGlance';
import { LocationDetails } from '../features/place/LocationDetails';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import controls from '../features/shared/controls.module.css';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconChevronDown, IconClose } from '../features/shared/icons';
import { TimeDetails } from '../features/timeline/TimeDetails';
import { Verdict } from '../features/verdict/Verdict';
import { WeatherDetails } from '../features/weather/WeatherDetails';
import styles from './MoonCard.module.css';
import { ShareButton } from './ShareButton';
import { useAppStore } from './store';
import { flushSync } from 'react-dom';
import { IconButton } from '../features/shared/Tip';
import { MORE_INFO_ID } from './MoreInfo';
import { Resting } from './Resting';
import { useIsCompact, useIsTabletUp } from './useIsTabletUp';
import { useMapCover } from './useMapCover';

/** Back to the map alone, and to the button that brings the card back. */
function hide() {
  flushSync(() => {
    useAppStore.getState().setMoonInfoOpen(false);
  });
  document.getElementById(MORE_INFO_ID)?.focus();
}

/** The place's and the moment's rows in the details' "More details". */
const DETAILS = (
  <>
    <LocationDetails />
    <TimeDetails />
  </>
);

/**
 * The Moon at a glance, over the map (top left from tablets up, at the bottom on phones): phase,
 * position, the map's key. "Show more" grows it into the full details, scrolling inside. It steps
 * aside while either pill's panel is open: from tablets up the panel takes its place; on phones the
 * map keeps the room between the panel and the screen's edge. On a phone, upright or sideways, it
 * also carries the verdict and waits behind "More info" until asked for.
 */
export function MoonCard({ className }: { className?: string | undefined }) {
  const tabletUp = useIsTabletUp();
  const compact = useIsCompact();
  const moonInfoOpen = useAppStore((s) => s.moonInfoOpen);
  const showVerdict = useAppStore((s) => s.showVerdict);
  const detailsOpen = useAppStore((s) => s.detailsOpen);
  const panelOpen = useAppStore((s) => s.openPanel !== null);
  const cover = useMapCover(tabletUp ? 'left' : 'bottom');
  const shown = !panelOpen && (!compact || moonInfoOpen);

  return (
    <div
      ref={cover}
      className={className ? `${styles.slot} ${className}` : styles.slot}
      hidden={!shown}
    >
      <GlassPanel
        as="section"
        id="moon-card"
        tabIndex={-1}
        aria-label="Moon"
        variant="overlay"
        className={styles.card}
      >
        <Resting shown={shown}>
          {compact && showVerdict ? <Verdict className={styles.verdict} /> : null}
          <ComputeBoundary>
            <MoonGlance />
            <MapKey />
          </ComputeBoundary>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.more}
              aria-expanded={detailsOpen}
              aria-controls="moon-details"
              onClick={() => useAppStore.getState().setDetailsOpen(!detailsOpen)}
            >
              {detailsOpen ? 'Show less' : 'Show more'}
              <span className={controls.caret}>
                <IconChevronDown />
              </span>
            </button>
            <div className={styles.end}>
              <ShareButton />
              {compact ? (
                <IconButton label="Hide the Moon" onClick={hide}>
                  <IconClose />
                </IconButton>
              ) : null}
            </div>
          </div>
          <div id="moon-details" className={styles.details} hidden={!detailsOpen}>
            {detailsOpen ? (
              <ComputeBoundary>
                <MoonDetails weather={<WeatherDetails />} details={DETAILS} />
              </ComputeBoundary>
            ) : null}
          </div>
        </Resting>
      </GlassPanel>
    </div>
  );
}
