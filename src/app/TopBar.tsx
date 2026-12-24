import { useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import controls from '../features/shared/controls.module.css';
import { formatCoordinates, formatPillTime } from '../features/shared/format';
import { GlassPanel } from '../features/shared/GlassPanel';
import { IconChevronDown, IconClock, IconPlace } from '../features/shared/icons';
import { useTimeZone } from '../features/shared/useTimeZone';
import { Verdict } from '../features/verdict/Verdict';
import { focusFirstField, PANEL_LABEL, panelId, pillId, type PanelName } from './panels';
import { useAppStore } from './store';
import styles from './TopBar.module.css';
import { useIsCompact } from './useIsTabletUp';
import { useMapCover } from './useMapCover';

/**
 * A pill: what is set now; pressing it opens (or closes) the panel that changes it. Opened from
 * the keyboard or a mouse, the panel's first field takes focus; opened by a tap, no field does:
 * on a touch screen a focused field pops up the keyboard or the calendar over the map.
 */
function Pill({
  panel,
  icon,
  className,
  children,
}: {
  panel: PanelName;
  icon: ReactNode;
  className: string | undefined;
  children: ReactNode;
}) {
  const open = useAppStore((s) => s.openPanel === panel);
  const pointerType = useRef('');
  return (
    <button
      id={pillId(panel)}
      type="button"
      className={`${styles.pill} ${className ?? ''}`}
      aria-expanded={open}
      aria-controls={panelId(panel)}
      onPointerDown={(e) => {
        pointerType.current = e.pointerType;
      }}
      onClick={(e) => {
        // Shown now, so its field can take focus. A click from the keyboard has no pointer.
        flushSync(() => {
          useAppStore.getState().setOpenPanel(open ? null : panel);
        });
        const tap = e.detail !== 0 && ['touch', 'pen'].includes(pointerType.current);
        if (!open && !tap) focusFirstField(panel);
      }}
    >
      {icon}
      <span className="visually-hidden">{PANEL_LABEL[panel]}: </span>
      <span className={styles.text}>{children}</span>
      <span className={`${controls.caret} ${styles.caret}`}>
        <IconChevronDown />
      </span>
    </button>
  );
}

function PlaceText() {
  const placeName = useAppStore((s) => s.placeName);
  const chosen = useAppStore((s) => s.placeChosen);
  const { latitude, longitude } = useAppStore((s) => s.observer);
  return (
    <span data-testid="place-name" className={chosen ? undefined : styles.invite}>
      {chosen ? (placeName ?? formatCoordinates(latitude, longitude)) : 'Pick a place'}
    </span>
  );
}

function TimeText() {
  const instant = useAppStore((s) => s.instant);
  const { weekday, moment } = formatPillTime(instant, useTimeZone());
  return (
    <>
      <span className={styles.weekday}>{weekday} </span>
      {moment}
    </>
  );
}

/**
 * The top of the map: the place and time pills and, except on phones, the verdict as a headline
 * (on phones it heads the Moon card instead). The pills' row is reported as covering the map's
 * top edge; the headline is not, so its height changing with the verdict (a second line with
 * "Try …") never moves the map while the time is scrubbed.
 */
export function TopBar({ className }: { className?: string | undefined }) {
  const compact = useIsCompact();
  const showVerdict = useAppStore((s) => s.showVerdict);
  const cover = useMapCover('top');
  return (
    <header className={className ? `${styles.bar} ${className}` : styles.bar}>
      <div ref={cover} className={styles.pills}>
        <Pill panel="place" icon={<IconPlace />} className={styles.place}>
          <PlaceText />
        </Pill>
        <Pill panel="time" icon={<IconClock />} className={styles.time}>
          <TimeText />
        </Pill>
      </div>
      {!compact && showVerdict ? (
        <GlassPanel className={styles.headline} data-arrow-moves="down">
          <Verdict />
        </GlassPanel>
      ) : null}
    </header>
  );
}
