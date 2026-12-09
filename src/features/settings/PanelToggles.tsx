import { PANEL_IDS, useAppStore } from '../../app/store';
import controls from '../shared/controls.module.css';
import { PANEL_TITLES } from '../shared/panelTitles';
import styles from './ViewOptions.module.css';

/** Open or collapse each result panel: the same state as the panel's own header. */
export function PanelToggles() {
  const panels = useAppStore((s) => s.panels);
  return (
    <fieldset className={controls.group}>
      <legend className={controls.groupTitle}>Panels</legend>
      <div className={styles.row}>
        {PANEL_IDS.map((id) => (
          <label key={id} className={controls.check}>
            <input
              type="checkbox"
              role="switch"
              name={`panel-${id}`}
              checked={panels[id]}
              onChange={(e) => useAppStore.getState().setPanelOpen(id, e.target.checked)}
            />
            {PANEL_TITLES[id]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
