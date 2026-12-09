import { useEffect, type ToggleEvent } from 'react';
import { About } from '../features/settings/About';
import { ViewOptions } from '../features/settings/ViewOptions';
import controls from '../features/shared/controls.module.css';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClose, IconSettings } from '../features/shared/icons';
import { IconButton } from '../features/shared/Tip';
import styles from './SettingsMenu.module.css';
import { useAppStore } from './store';
import { useIsTabletUp } from './useIsTabletUp';

const MENU_ID = 'settings-menu';
const BUTTON_ID = 'settings-button';
const GAP = 6;
const MARGIN = 8;
/** Below this the menu scrolls inside the page rather than shrink further. */
const MIN_HEIGHT = 240;

/** Puts the menu under the gear, right edges aligned, in page coordinates (it scrolls with it). */
function place(menu: HTMLElement) {
  const button = document.getElementById(BUTTON_ID);
  if (!button) return;
  const r = button.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  menu.style.top = `${String(r.bottom + GAP + window.scrollY)}px`;
  menu.style.right = `${String(Math.max(MARGIN, width - r.right))}px`;
  menu.style.maxHeight = `${String(Math.max(MIN_HEIGHT, window.innerHeight - r.bottom - GAP - MARGIN))}px`;
}

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={controls.check}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => {
          onChange(e.target.checked);
        }}
      />
      {label}
    </label>
  );
}

/** Which panels show, and how: the same states as the panels' own controls. */
function PanelOptions() {
  const tabletUp = useIsTabletUp();
  const showVerdict = useAppStore((s) => s.showVerdict);
  const moonOpen = useAppStore((s) => s.panels.moon);
  const timelineExpanded = useAppStore((s) => s.timelineExpanded);
  const moonlight = useAppStore((s) => s.moonlight);
  const store = useAppStore.getState;
  return (
    <>
      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Panels</legend>
        <div>
          <Switch
            label="Viewing verdict"
            checked={showVerdict}
            onChange={(on) => store().setShowVerdict(on)}
          />
          <Switch
            label="Moon panel open"
            checked={moonOpen}
            onChange={(on) => store().setPanelOpen('moon', on)}
          />
          {/* Phones have no room beside the map: the timeline always sits in Place and time. */}
          {tabletUp ? (
            <Switch
              label="Wide timeline below the map"
              checked={timelineExpanded}
              onChange={(on) => store().setTimelineExpanded(on)}
            />
          ) : null}
        </div>
      </fieldset>
      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Effects</legend>
        <Switch label="Moonlight" checked={moonlight} onChange={(on) => store().setMoonlight(on)} />
        <p className={controls.hint}>
          The map and the panel edges glow from the Moon’s direction, brighter when it is high and
          full.
        </p>
      </fieldset>
    </>
  );
}

/**
 * The gear at the top right of the map and its menu: everything that only changes how the app
 * looks (panels, effects, display, units) and the credits. A popover: Esc or a click outside
 * closes it, and Tab goes from the gear straight into it.
 */
export function SettingsMenu() {
  // Kept under the gear when the window resizes (an iPad turning) while it is open.
  useEffect(() => {
    const onResize = () => {
      const menu = document.getElementById(MENU_ID);
      if (menu?.matches(':popover-open')) place(menu);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <>
      <div className={styles.corner}>
        <IconButton label="Settings" id={BUTTON_ID} popoverTarget={MENU_ID}>
          <IconSettings />
        </IconButton>
      </div>
      <GlassPanel
        id={MENU_ID}
        variant="overlay"
        className={styles.menu}
        popover="auto"
        role="dialog"
        aria-labelledby="settings-heading"
        onBeforeToggle={(e: ToggleEvent<HTMLElement>) => {
          if (e.newState === 'open') place(e.currentTarget);
        }}
      >
        <div className={styles.header}>
          <h2 id="settings-heading" className={styles.title}>
            Settings
          </h2>
          <IconButton label="Close settings" popoverTarget={MENU_ID} popoverTargetAction="hide">
            <IconClose />
          </IconButton>
        </div>
        <div className={styles.body}>
          <PanelOptions />
          <ViewOptions />
          <About />
        </div>
      </GlassPanel>
    </>
  );
}
