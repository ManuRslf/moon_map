import { Activity, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import controls from '../features/shared/controls.module.css';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClock, IconPanelClose, IconPanelOpen, IconSearch } from '../features/shared/icons';
import styles from './SettingsPanel.module.css';
import { useAppStore } from './store';

const PANEL_ID = 'settings-panel';
const RAIL_SHORTCUTS = [
  { label: 'Find a place', target: 'place-query', Icon: IconSearch },
  { label: 'Date and time', target: 'date-input', Icon: IconClock },
] as const;

/**
 * Settings floating over the left of the map (≥ 768 px), collapsible to an icon rail. The panel
 * stays mounted while collapsed (Activity keeps typed text). Its right edge is reported to the
 * store, and the map pads its camera by it, so the observer is never hidden behind it.
 */
export function SettingsPanel({ children }: { children: ReactNode }) {
  // Open by default on desktop, collapsed on tablets where it would cover most of the map.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const aside = useRef<HTMLElement>(null);
  const focusNext = useRef<string | null>(null);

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
    focusNext.current = 'settings-expand';
    setOpen(false);
  };

  return (
    <aside ref={aside} className={styles.aside} aria-label="Settings">
      {open ? null : (
        <GlassPanel variant="overlay" className={styles.rail}>
          <button
            id="settings-expand"
            type="button"
            className={controls.iconButton}
            aria-label="Show settings"
            aria-expanded="false"
            aria-controls={PANEL_ID}
            onClick={() => show('settings-collapse')}
          >
            <IconPanelOpen />
          </button>
          {RAIL_SHORTCUTS.map(({ label, target, Icon }) => (
            <button
              key={target}
              type="button"
              className={controls.iconButton}
              aria-label={label}
              onClick={() => show(target)}
            >
              <Icon />
            </button>
          ))}
        </GlassPanel>
      )}
      <Activity mode={open ? 'visible' : 'hidden'}>
        <GlassPanel id={PANEL_ID} variant="overlay" className={styles.panel}>
          <div className={styles.header}>
            <h2 className={styles.title}>Settings</h2>
            <button
              id="settings-collapse"
              type="button"
              className={controls.iconButton}
              aria-label="Collapse settings"
              aria-expanded="true"
              aria-controls={PANEL_ID}
              onClick={collapse}
            >
              <IconPanelClose />
            </button>
          </div>
          <div className={styles.body}>{children}</div>
        </GlassPanel>
      </Activity>
    </aside>
  );
}
