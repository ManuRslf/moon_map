import { useRef } from 'react';
import controls from '../features/shared/controls.module.css';
import { formatClock } from '../features/shared/format';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClose } from '../features/shared/icons';
import { useTimeZone } from '../features/shared/useTimeZone';
import styles from './SettingsSheet.module.css';
import { useAppStore } from './store';
import { useSettingsSlot } from './useSettingsSlot';

/**
 * Phones (< 768 px): a solid bar fixed to the bottom keeps the place and time in view and opens
 * the settings as a modal bottom sheet (<dialog>: focus trap, Esc, inert page behind). `host`
 * holds the settings themselves (see useSettingsSlot).
 */
export function SettingsSheet({ host }: { host: HTMLElement }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const slot = useSettingsSlot(host);
  const placeName = useAppStore((s) => s.placeName);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const timeZone = useTimeZone();
  const close = () => dialog.current?.close();
  // Only a press that both starts and ends on the backdrop closes the sheet, not a drag (text
  // selection, a swipe) that starts inside the panel and ends outside it.
  const pressedBackdrop = useRef(false);

  return (
    <>
      <div className={styles.bar}>
        <p className={styles.summary}>
          <span className={styles.place}>
            {placeName ?? `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`}
          </span>
          <span className={styles.time}>
            {formatClock(instant, timeZone)}, {timeZone}
          </span>
        </p>
        <button
          type="button"
          className={controls.button}
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          Settings
        </button>
      </div>
      {/* A click on the dialog itself (not its panel) is a click on the backdrop. */}
      <dialog
        ref={dialog}
        className={styles.sheet}
        aria-labelledby="sheet-heading"
        onPointerDown={(e) => {
          pressedBackdrop.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          if (pressedBackdrop.current && e.target === e.currentTarget) close();
        }}
      >
        <GlassPanel variant="overlay" className={styles.panel}>
          <div className={styles.header}>
            <h2 id="sheet-heading" className={styles.title}>
              Settings
            </h2>
            <button
              type="button"
              className={controls.iconButton}
              aria-label="Close settings"
              onClick={close}
            >
              <IconClose />
            </button>
          </div>
          <div ref={slot} className={styles.body} />
        </GlassPanel>
      </dialog>
    </>
  );
}
