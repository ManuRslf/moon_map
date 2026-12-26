import { useEffect, useRef, type ReactNode } from 'react';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconClose } from '../features/shared/icons';
import { IconButton } from '../features/shared/Tip';
import { PANEL_LABEL, panelId, pillId, type PanelName } from './panels';
import styles from './PillPanel.module.css';
import { Resting } from './Resting';
import { Slot } from './Slot';
import { useAppStore } from './store';
import { useIsTabletUp } from './useIsTabletUp';

const close = () => useAppStore.getState().setOpenPanel(null);

/**
 * The panel a pill opens. Always mounted (typed text survives closing it and a change of
 * layout), hidden and resting while closed. Its pill focuses its first field (TopBar); closing (Esc, Close,
 * the pill, a tap on the map) hands focus back to the pill. From tablets up it drops down on the left;
 * on phones the place drops down from the top and the time rises from the bottom, so part of the
 * map stays in view.
 */
export function PillPanel({
  panel,
  className,
  children,
}: {
  panel: PanelName;
  className?: string | undefined;
  children: ReactNode;
}) {
  const open = useAppStore((s) => s.openPanel === panel);
  const tabletUp = useIsTabletUp();
  const wasOpen = useRef(open);

  useEffect(() => {
    if (!open && wasOpen.current) {
      const element = document.getElementById(panelId(panel));
      // Back to the pill, unless the user has already moved on (e.g. to the other pill).
      const active = document.activeElement;
      if (!active || active === document.body || element?.contains(active)) {
        document.getElementById(pillId(panel))?.focus();
      }
    }
    wasOpen.current = open;
  }, [open, panel]);

  useEffect(() => {
    if (!open) return;
    // A tooltip handles its own Esc first (and stops it there). Taking the key also stops the
    // browser's own Esc in a search field, which would empty it: typed text survives closing.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <Slot
      side={tabletUp ? 'left' : panel === 'place' ? 'top' : 'bottom'}
      shown={open}
      onSwipeAway={close}
      id={panelId(panel)}
      role="dialog"
      aria-labelledby={`${panelId(panel)}-title`}
      className={className}
    >
      <GlassPanel variant="overlay" className={styles.panel}>
        <div className={styles.header}>
          <h2 id={`${panelId(panel)}-title`} className={styles.title}>
            {PANEL_LABEL[panel]}
          </h2>
          <IconButton label="Close" onClick={close}>
            <IconClose />
          </IconButton>
        </div>
        <div className={styles.body}>
          <Resting shown={open}>{children}</Resting>
        </div>
      </GlassPanel>
    </Slot>
  );
}

/**
 * While a panel is open, a clear layer over the map: a tap on the map closes the panel and does
 * nothing else (it never moves the observer).
 */
export function Scrim() {
  const open = useAppStore((s) => s.openPanel !== null);
  return open ? <div className={styles.scrim} aria-hidden="true" onClick={close} /> : null;
}
