import { useAppStore, type Units } from '../../app/store';
import controls from '../shared/controls.module.css';
import { TERMS } from '../shared/terms';
import { Term } from '../shared/Tip';

const UNIT_CHOICES: { value: Units; label: string }[] = [
  { value: 'metric', label: 'km, m' },
  { value: 'imperial', label: 'mi, ft' },
];

/** Layers, refraction and units: the settings that change how things are shown. */
export function ViewOptions() {
  const refraction = useAppStore((s) => s.refraction);
  const units = useAppStore((s) => s.units);
  const showClouds = useAppStore((s) => s.showClouds);
  return (
    <>
      <fieldset className={controls.group}>
        <legend className={controls.groupTitle}>Layers</legend>
        <label className={controls.check}>
          <input
            type="checkbox"
            name="clouds"
            checked={showClouds}
            onChange={(e) => useAppStore.getState().setShowClouds(e.target.checked)}
          />
          Clouds
        </label>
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
    </>
  );
}
