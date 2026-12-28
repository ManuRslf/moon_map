import { useEffect, type ToggleEvent } from 'react';
import { AlpsOptions } from '../features/alps/AlpsOptions';
import { About } from '../features/settings/About';
import { ViewOptions } from '../features/settings/ViewOptions';
import controls from '../features/shared/controls.module.css';
import { canVibrate } from '../features/shared/feel';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClose, IconSettings } from '../features/shared/icons';
import { IconButton } from '../features/shared/Tip';
import { CARD_IDS } from './cards';
import styles from './SettingsMenu.module.css';
import { useAppStore } from './store';

const { card: SETTINGS_MENU_ID, button: SETTINGS_BUTTON_ID } = CARD_IDS.settings;

const GAP = 6;
const MARGIN = 8;
/** Below this the menu scrolls inside the page rather than shrink further. */
const MIN_HEIGHT = 240;

/** Puts the menu under the gear, right edges aligned, in page coordinates. */
function place(menu: HTMLElement) {
  const button = document.getElementById(SETTINGS_BUTTON_ID);
  if (!button) return;
  const r = button.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  menu.style.top = `${String(r.bottom + GAP + window.scrollY)}px`;
  menu.style.right = `${String(Math.max(MARGIN, width - r.right))}px`;
  const room = window.innerHeight - r.bottom - GAP - MARGIN;
  menu.style.maxHeight = `max(${String(MIN_HEIGHT)}px, ${String(room)}px - var(--safe-bottom))`;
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

/** What shows over the map, and the moonlight effect. */
function PanelOptions() {
  const showVerdict = useAppStore((s) => s.showVerdict);
  const moonlight = useAppStore((s) => s.moonlight);
  const tickSound = useAppStore((s) => s.tickSound);
  const vibration = useAppStore((s) => s.vibration);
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
      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Sliding the time</legend>
        <Switch
          label="Tick sound"
          checked={tickSound}
          onChange={(on) => store().setTickSound(on)}
        />
        {canVibrate ? (
          <Switch
            label="Vibration"
            checked={vibration}
            onChange={(on) => store().setVibration(on)}
          />
        ) : null}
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
  // Closed by something else: Back, or another card opened from the keyboard.
  const open = useAppStore((s) => s.openCard === 'settings');
  useEffect(() => {
    const menu = document.getElementById(SETTINGS_MENU_ID);
    if (!open && menu?.matches(':popover-open')) menu.hidePopover();
  }, [open]);

  // Kept under the gear when the window resizes (an iPad turning) while it is open.
  useEffect(() => {
    const onResize = () => {
      const menu = document.getElementById(SETTINGS_MENU_ID);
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
        <IconButton label="Settings" id={SETTINGS_BUTTON_ID} popoverTarget={SETTINGS_MENU_ID}>
          <IconSettings />
        </IconButton>
      </div>
      <GlassPanel
        id={SETTINGS_MENU_ID}
        variant="overlay"
        className={styles.menu}
        popover="auto"
        role="dialog"
        aria-labelledby="settings-heading"
        onBeforeToggle={(e: ToggleEvent<HTMLElement>) => {
          const { openCard, setOpenCard } = useAppStore.getState();
          if (e.newState === 'open') {
            setOpenCard('settings');
            place(e.currentTarget);
          } else if (openCard === 'settings') {
            setOpenCard(null);
          }
        }}
      >
        <div className={styles.header}>
          <h2 id="settings-heading" className={styles.title}>
            Settings
          </h2>
          <IconButton
            label="Close settings"
            popoverTarget={SETTINGS_MENU_ID}
            popoverTargetAction="hide"
          >
            <IconClose />
          </IconButton>
        </div>
        <div className={styles.body}>
          <PanelOptions />
          <AlpsOptions />
          <ViewOptions />
          <About />
          <p className={controls.hint}>
            <a href="/legal.html">Privacy and terms</a>
          </p>
        </div>
      </GlassPanel>
    </>
  );
}
