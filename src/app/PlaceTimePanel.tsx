import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClock, IconPanelClose, IconPanelOpen, IconSearch } from '../features/shared/icons';
import { IconButton } from '../features/shared/Tip';
import styles from './PlaceTimePanel.module.css';
import { useAppStore } from './store';
import { useHostSlot } from './useHostSlot';

const PANEL_ID = 'place-time-panel';
const RAIL_SHORTCUTS = [
  { label: 'Find a place', target: 'place-query', Icon: IconSearch },
  { label: 'Date and time', target: 'date-input', Icon: IconClock },
] as const;

/**
 * Place and time, floating over the left of the map (≥ 768 px), collapsible to an icon rail.
 * Collapsing only hides the panel, so typed text stays. Its right edge is reported to the store,
 * and the map pads its camera by it, so the observer is never hidden behind it. `host` holds the
 * controls themselves (see useHostSlot).
 */
export function PlaceTimePanel({ host }: { host: HTMLElement }) {
  // Open by default on desktop, collapsed on tablets where it would cover most of the map.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const aside = useRef<HTMLElement>(null);
  const focusNext = useRef<string | null>(null);
  const slot = useHostSlot(host);

  useLayoutEffect(() => {
    const element = aside.current;
    if (!element) return;
    const { setMapInsetLeft } = useAppStore.getState();
    const observer = new ResizeObserver(() => {
      setMapInsetLeft(Math.round(element.offsetLeft + element.offsetWidth));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setMapInsetLeft(0);
    };
  }, []);

  // After opening or collapsing, focus goes where the user was headed (the control they picked,
  // or the toggle that replaced the one they pressed), never back to the page start.
  useEffect(() => {
    const id = focusNext.current;
    focusNext.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [open]);

  const show = (focusId: string) => {
    focusNext.current = focusId;
    setOpen(true);
  };
  const collapse = () => {
    focusNext.current = 'place-time-expand';
    setOpen(false);
  };

  return (
    <aside ref={aside} className={styles.aside} aria-label="Place and time">
      {open ? null : (
        <GlassPanel variant="overlay" className={styles.rail}>
          <IconButton
            label="Show place and time"
            id="place-time-expand"
            aria-expanded="false"
            aria-controls={PANEL_ID}
            onClick={() => show('place-time-collapse')}
          >
            <IconPanelOpen />
          </IconButton>
          {RAIL_SHORTCUTS.map(({ label, target, Icon }) => (
            <IconButton key={target} label={label} onClick={() => show(target)}>
              <Icon />
            </IconButton>
          ))}
        </GlassPanel>
      )}
      <GlassPanel id={PANEL_ID} variant="overlay" className={styles.panel} hidden={!open}>
        <div className={styles.header}>
          <h2 className={styles.title}>Place and time</h2>
          <IconButton
            label="Collapse place and time"
            id="place-time-collapse"
            aria-expanded="true"
            aria-controls={PANEL_ID}
            onClick={collapse}
          >
            <IconPanelClose />
          </IconButton>
        </div>
        <div ref={slot} className={styles.body} />
      </GlassPanel>
    </aside>
  );
}
