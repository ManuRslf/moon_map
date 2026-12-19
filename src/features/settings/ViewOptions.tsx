import { useAppStore, type Units } from '../../app/store';
import controls from '../shared/controls.module.css';
import { TERMS } from '../shared/terms';
import { Term, Tip } from '../shared/Tip';
import styles from './ViewOptions.module.css';

const UNIT_CHOICES: { value: Units; label: string }[] = [
  { value: 'metric', label: 'km, m' },
  { value: 'imperial', label: 'mi, ft' },
];

const LATER = {
  view3d: 'The 3D view comes in a later version.',
  buildings: 'Buildings come with the 3D view.',
} as const;

/**
 * View, layers, refraction and units: the settings that change how things are shown. Options not
 * built yet are disabled; a tooltip (and, for screen readers, a description) says when they come.
 */
export function ViewOptions() {
  const refraction = useAppStore((s) => s.refraction);
  const units = useAppStore((s) => s.units);
  const showClouds = useAppStore((s) => s.showClouds);
  return (
    <>
      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>View</legend>
        <div className={controls.segments}>
          <label className={controls.segment}>
            <input type="radio" name="view" value="2d" defaultChecked />
            2D map
          </label>
          <Tip text={LATER.view3d}>
            <label className={controls.segment}>
              <input type="radio" name="view" value="3d" disabled aria-describedby="later-3d" />
              3D view
            </label>
          </Tip>
        </div>
      </fieldset>

      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Layers</legend>
        <div className={styles.row}>
          <Tip text={LATER.buildings}>
            <label className={controls.check}>
              <input type="checkbox" name="buildings" disabled aria-describedby="later-buildings" />
              Buildings
            </label>
          </Tip>
          <label className={controls.check}>
            <input
              type="checkbox"
              name="clouds"
              checked={showClouds}
              onChange={(e) => useAppStore.getState().setShowClouds(e.target.checked)}
            />
            Clouds
          </label>
        </div>
      </fieldset>

      <div className={controls.group}>
        {/* The term sits outside the switch's label, so tapping it never flips the switch. */}
        <h3 className={controls.groupTitle}>
          <Term tip={TERMS.refraction}>Refraction</Term>
        </h3>
        <label className={controls.check}>
          <input
            type="checkbox"
            role="switch"
            name="refraction"
            checked={refraction}
            onChange={(e) => useAppStore.getState().setRefraction(e.target.checked)}
          />
          Include atmospheric refraction
        </label>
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
      </fieldset>

      <p className="visually-hidden">
        <span id="later-3d">{LATER.view3d}</span>
        <span id="later-buildings">{LATER.buildings}</span>
      </p>
    </>
  );
}
