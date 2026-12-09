import { useAppStore, type Units } from '../../app/store';
import controls from '../shared/controls.module.css';
import styles from './ViewOptions.module.css';

const UNIT_CHOICES: { value: Units; label: string }[] = [
  { value: 'metric', label: 'km, m' },
  { value: 'imperial', label: 'mi, ft' },
];

/** View, layers, refraction and units: the settings that only change how things are shown. */
export function ViewOptions() {
  const refraction = useAppStore((s) => s.refraction);
  const units = useAppStore((s) => s.units);
  return (
    <>
      <fieldset className={controls.group} aria-describedby="view-hint">
        <legend className={controls.groupTitle}>View</legend>
        <div className={controls.segments}>
          <label className={controls.segment}>
            <input type="radio" name="view" value="2d" defaultChecked />
            2D map
          </label>
          <label className={controls.segment}>
            <input type="radio" name="view" value="3d" disabled />
            3D view
          </label>
        </div>
        <p id="view-hint" className={controls.hint}>
          The 3D street-level view comes in a later version.
        </p>
      </fieldset>

      <fieldset className={controls.group} aria-describedby="layers-hint">
        <legend className={controls.groupTitle}>Layers</legend>
        <div className={styles.row}>
          <label className={controls.check}>
            <input type="checkbox" name="buildings" disabled />
            Buildings
          </label>
          <label className={controls.check}>
            <input type="checkbox" name="clouds" disabled />
            Clouds
          </label>
        </div>
        <p id="layers-hint" className={controls.hint}>
          Buildings come with the 3D view, clouds with the weather forecast.
        </p>
      </fieldset>

      <div className={controls.group}>
        <h3 className={controls.groupTitle}>Sky</h3>
        <label className={controls.check}>
          <input
            type="checkbox"
            role="switch"
            name="refraction"
            checked={refraction}
            aria-describedby="refraction-hint"
            onChange={(e) => useAppStore.getState().setRefraction(e.target.checked)}
          />
          Include atmospheric refraction
        </label>
        <p id="refraction-hint" className={controls.hint}>
          The air lifts the Moon’s image by about half a degree near the horizon.
        </p>
      </div>

      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Units</legend>
        <div className={controls.segments}>
          {UNIT_CHOICES.map(({ value, label }) => (
            <label key={value} className={controls.segment}>
              <input
                type="radio"
                name="units"
                value={value}
                checked={units === value}
                onChange={() => useAppStore.getState().setUnits(value)}
              />
              {label}
            </label>
          ))}
        </div>
        <p className={controls.hint}>
          Angles are always in degrees, times in the place’s local time.
        </p>
      </fieldset>
    </>
  );
}
