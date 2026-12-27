import { MapKey } from '../features/map2d/MapKey';
import { MoonDetails } from '../features/moon/MoonDetails';
import { MoonGlance } from '../features/moon/MoonGlance';
import { LocationDetails } from '../features/place/LocationDetails';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import controls from '../features/shared/controls.module.css';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconChevronDown, IconClose } from '../features/shared/icons';
import { IconButton } from '../features/shared/Tip';
import { TimeDetails } from '../features/timeline/TimeDetails';
import { Timeline } from '../features/timeline/Timeline';
import { Verdict } from '../features/verdict/Verdict';
import { WeatherDetails } from '../features/weather/WeatherDetails';
import { CARD_IDS, closeCard } from './cards';
import styles from './MoonCard.module.css';
import { Resting } from './Resting';
import { useIsCompact, useIsUpright } from './screen';
import { ShareButton } from './ShareButton';
import { Slot } from './Slot';
import { useAppStore } from './store';

/** The place's and the moment's rows in the details' "More details". */
const DETAILS = (
  <>
    <LocationDetails />
    <TimeDetails />
  </>
);

/**
 * "More info": the verdict, the Moon at a glance, and its day as a graph with the clouds and the slider that
 * moves the time. "Show more" grows it into everything else, scrolling inside. Never there on
 * arrival: it grows out of its button (MoreInfo) at the bottom of the map.
 */
export function MoonCard({ className }: { className?: string | undefined }) {
  const upright = useIsUpright();
  const compact = useIsCompact();
  const shown = useAppStore((s) => s.openCard === 'info');
  const showVerdict = useAppStore((s) => s.showVerdict);
  const detailsOpen = useAppStore((s) => s.detailsOpen);
  const glance = (
    <ComputeBoundary>
      <MoonGlance />
    </ComputeBoundary>
  );

  return (
    <Slot
      edge="bottom"
      // On a wide screen the map has room beside it, and stays still.
      cover={compact ? (upright ? 'bottom' : 'right') : undefined}
      shown={shown}
      onSwipeAway={closeCard}
      className={className}
    >
      <GlassPanel
        as="section"
        id={CARD_IDS.info.card}
        tabIndex={-1}
        aria-label="Moon"
        variant="overlay"
        className={styles.card}
      >
        <Resting shown={shown}>
          <div className={styles.head}>
            {showVerdict ? <Verdict /> : glance}
            <div className={styles.close}>
              <IconButton label="Close" onClick={closeCard}>
                <IconClose />
              </IconButton>
            </div>
          </div>
          {showVerdict ? glance : null}
          <div role="group" className={styles.graph} aria-label="Timeline">
            <ComputeBoundary>
              <Timeline more={detailsOpen} />
            </ComputeBoundary>
          </div>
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
            <ShareButton />
          </div>
          <div id="moon-details" className={styles.details} hidden={!detailsOpen}>
            {detailsOpen ? (
              <ComputeBoundary>
                <MapKey />
                <MoonDetails weather={<WeatherDetails />} details={DETAILS} />
              </ComputeBoundary>
            ) : null}
          </div>
        </Resting>
      </GlassPanel>
    </Slot>
  );
}
