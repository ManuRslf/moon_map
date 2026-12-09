import type { ReactNode } from 'react';
import { useAppStore, type PanelId } from '../../app/store';
import { ComputeBoundary } from './ComputeBoundary';
import { GlassPanel } from './GlassPanel';
import { IconChevronDown } from './icons';
import { PANEL_TITLES } from './panelTitles';
import styles from './Panel.module.css';

interface Props {
  id: PanelId;
  /** One line in the header while collapsed (an element: it renders inside a boundary). */
  summary: ReactNode;
  className?: string | undefined;
  children: ReactNode;
}

/**
 * A glass result panel. Its header opens and collapses it (the same state as its switch in the
 * settings); collapsed, it keeps a one-line summary. Contents render only while open, inside an
 * error boundary that starts over whenever the place, time or refraction change.
 */
export function Panel({ id, summary, className, children }: Props) {
  const open = useAppStore((s) => s.panels[id]);
  const titleId = `${id}-panel-title`;
  const bodyId = `${id}-panel-body`;

  return (
    <GlassPanel
      as="article"
      aria-labelledby={titleId}
      className={className ? `${styles.panel} ${className}` : styles.panel}
    >
      <h2 className={styles.heading}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => useAppStore.getState().setPanelOpen(id, !open)}
        >
          <span id={titleId} className={styles.title}>
            {PANEL_TITLES[id]}
          </span>
          {open ? null : (
            <span className={styles.summary} data-testid={`${id}-summary`}>
              <ComputeBoundary fallback={null}>{summary}</ComputeBoundary>
            </span>
          )}
          <span className={open ? styles.chevronOpen : styles.chevron}>
            <IconChevronDown />
          </span>
        </button>
      </h2>
      <div id={bodyId} className={styles.body} hidden={!open}>
        {open ? <ComputeBoundary>{children}</ComputeBoundary> : null}
      </div>
    </GlassPanel>
  );
}
