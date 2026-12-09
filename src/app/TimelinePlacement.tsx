import controls from '../features/shared/controls.module.css';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconCollapse, IconExpand } from '../features/shared/icons';
import { Tip } from '../features/shared/Tip';
import { useAppStore } from './store';
import styles from './TimelinePlacement.module.css';
import { useHostSlot } from './useHostSlot';
import { useIsTabletUp } from './useIsTabletUp';
import { useTimelineExpanded } from './useTimelineExpanded';

const TOGGLE_ID = 'timeline-toggle';

function Slot({ host }: { host: HTMLElement }) {
  return <div ref={useHostSlot(host)} className={styles.slot} />;
}

/**
 * The timeline's section in Place and time: its heading, the Expand control (tablets and up) and,
 * unless expanded, the timeline itself (`host`, see useHostSlot).
 */
export function TimelineSection({ host }: { host: HTMLElement }) {
  const tabletUp = useIsTabletUp();
  const expanded = useTimelineExpanded();
  const label = expanded ? 'Collapse timeline' : 'Expand timeline';
  return (
    // A group, not a region: the expanded panel is the one "Timeline" landmark.
    <div role="group" className={styles.section} aria-labelledby="timeline-heading">
      <div className={styles.head}>
        <h3 id="timeline-heading" className={controls.groupTitle}>
          Timeline
        </h3>
        {tabletUp ? (
          <Tip text={expanded ? 'Back into Place and time' : 'Wider, below the map'}>
            <button
              id={TOGGLE_ID}
              type="button"
              className={controls.iconButton}
              aria-label={label}
              onClick={() => useAppStore.getState().setTimelineExpanded(!expanded)}
            >
              {expanded ? <IconCollapse /> : <IconExpand />}
            </button>
          </Tip>
        ) : null}
      </div>
      {expanded ? <p className={controls.hint}>Shown below the map.</p> : <Slot host={host} />}
    </div>
  );
}

/** The expanded timeline: a full-width panel right under the map, for a wider chart. */
export function TimelineDock({ host }: { host: HTMLElement }) {
  return (
    <GlassPanel as="section" aria-labelledby="timeline-dock-heading" className={styles.dock}>
      <div className={styles.head}>
        <h2 id="timeline-dock-heading" className={controls.groupTitle}>
          Timeline
        </h2>
        <Tip text="Back into Place and time">
          <button
            type="button"
            className={controls.iconButton}
            aria-label="Collapse timeline"
            onClick={() => {
              useAppStore.getState().setTimelineExpanded(false);
              // The dock goes away: continue from the toggle in Place and time or, while that
              // panel is collapsed to the rail, from the button that reopens it.
              const toggle = document.getElementById(TOGGLE_ID);
              (toggle?.checkVisibility()
                ? toggle
                : document.getElementById('place-time-expand')
              )?.focus();
            }}
          >
            <IconCollapse />
          </button>
        </Tip>
      </div>
      <Slot host={host} />
    </GlassPanel>
  );
}
