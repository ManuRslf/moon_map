import { useState, type SubmitEvent } from 'react';
import { useAppStore, type Units } from '../../app/store';
import { roundObserver } from '../../app/urlState';
import { OBSERVER_LIMITS, type Observer } from '../../core/types';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import controls from '../shared/controls.module.css';
import { IconApply, IconCoordinates, IconElevation } from '../shared/icons';
import { lookUpElevation } from '../shared/lookUpElevation';
import { TERMS } from '../shared/terms';
import { IconButton, Term, Tip } from '../shared/Tip';
import { elevationUnit, feetToMetres, metresToFeet } from '../shared/units';
import styles from './CoordinatesForm.module.css';

interface Props {
  elevation: ElevationProvider;
  /** Another place was applied. */
  onMoved: () => void;
}

interface FieldsProps extends Props {
  observer: Observer;
  units: Units;
}

type Range = readonly [number, number];

function parse(value: string, [min, max]: Range): number | null {
  const trimmed = value.trim();
  const n = Number(trimmed);
  return trimmed !== '' && Number.isFinite(n) && n >= min && n <= max ? n : null;
}

const span = ([min, max]: Range) => `${String(min).replace('-', '−')} to ${max}`;

/** Elevation limits in the unit the field shows (whole feet inside the metre limits). */
function elevationLimits(units: Units): Range {
  const [min, max] = OBSERVER_LIMITS.elevationM;
  return units === 'metric'
    ? [min, max]
    : [Math.ceil(metresToFeet(min)), Math.floor(metresToFeet(max))];
}

const limitsMessage = (units: Units) =>
  `Use latitude ${span(OBSERVER_LIMITS.latitude)}, longitude ${span(OBSERVER_LIMITS.longitude)} ` +
  `(east positive) and elevation ${span(elevationLimits(units))} ${elevationUnit(units)}.`;

/** What the user typed per field; null = untouched, so the field shows the stored value. */
type Draft = Record<keyof Observer, string | null>;
const UNTOUCHED: Draft = { latitude: null, longitude: null, elevationM: null };

/**
 * Remounted (via key) when the coordinates or units change. Untouched fields follow the store, so
 * an elevation lookup landing while the user types doesn't wipe what they typed. The elevation
 * field shows and accepts the chosen unit; the store always keeps metres.
 */
function CoordinateFields({ observer, elevation, units, onMoved }: FieldsProps) {
  const [draft, setDraft] = useState<Draft>(UNTOUCHED);
  const [error, setError] = useState('');
  const elevationStatus = useAppStore((s) => s.elevationStatus);
  const stored = (key: keyof Draft) =>
    key === 'elevationM' && units === 'imperial'
      ? String(Math.round(metresToFeet(observer.elevationM)))
      : String(observer[key]);
  const shown = (key: keyof Draft) => draft[key] ?? stored(key);

  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const latitude = parse(shown('latitude'), OBSERVER_LIMITS.latitude);
    const longitude = parse(shown('longitude'), OBSERVER_LIMITS.longitude);
    const typedElevation = parse(shown('elevationM'), elevationLimits(units));
    if (latitude === null || longitude === null || typedElevation === null) {
      setError(limitsMessage(units));
      const firstInvalid =
        latitude === null ? 'latitude' : longitude === null ? 'longitude' : 'elevationM';
      document.getElementById(`coord-${firstInvalid}`)?.focus();
      return;
    }
    const elevationM = units === 'metric' ? typedElevation : feetToMetres(typedElevation);
    setError('');
    // The store keeps URL precision: compare at that precision so an untouched form is a no-op.
    const next = roundObserver({ latitude, longitude, elevationM });
    const moved = next.latitude !== observer.latitude || next.longitude !== observer.longitude;
    const elevationTyped = draft.elevationM !== null;
    const { setObserver, placeName, elevationKnown } = useAppStore.getState();
    if (!moved && !elevationTyped && elevationKnown) return;
    // A new spot without a typed elevation: sea level until the lookup answers.
    const known = elevationTyped || (!moved && elevationKnown);
    setObserver(known ? next : { ...next, elevationM: 0 }, moved ? null : placeName, {
      elevationKnown: known,
    });
    setDraft(UNTOUCHED);
    if (!known) void lookUpElevation(elevation);
    if (moved) onMoved();
  }

  const field = (key: keyof Draft, label: string, unit: string, tip?: string) => (
    <div className={styles.field}>
      {tip ? (
        // Not a <label>: tapping the term shows its definition without focusing the field.
        <span>
          <Term tip={tip}>{label}</Term>
        </span>
      ) : (
        <label htmlFor={`coord-${key}`}>{label}</label>
      )}
      <div className={styles.inputWithUnit}>
        <input
          id={`coord-${key}`}
          aria-label={tip ? label : undefined}
          name={key}
          inputMode="decimal"
          autoComplete="off"
          value={shown(key)}
          onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        />
        <span aria-hidden="true">{unit}</span>
      </div>
    </div>
  );

  return (
    <form className={styles.form} onSubmit={apply} aria-label="Coordinates">
      <div className={styles.grid}>
        {field('latitude', 'Latitude', '°')}
        {field('longitude', 'Longitude', '°')}
        {field('elevationM', 'Elevation', elevationUnit(units), TERMS.elevation)}
        {/* Beside the elevation: its lookup, then the form's action. */}
        <div className={styles.actions}>
          <Tip text="Look up the ground elevation for these coordinates">
            <button
              type="button"
              className={controls.iconButton}
              aria-label="Look up elevation"
              onClick={() => void lookUpElevation(elevation)}
            >
              <IconElevation />
            </button>
          </Tip>
          <IconButton
            label="Apply"
            type="submit"
            className={`${controls.iconButton} ${controls.primary}`}
          >
            <IconApply />
          </IconButton>
        </div>
      </div>
      <p className={styles.status} aria-live="polite">
        {error ||
          (elevationStatus.state === 'loading'
            ? 'Looking up the ground elevation…'
            : elevationStatus.state === 'error'
              ? elevationStatus.message
              : '')}
      </p>
    </form>
  );
}

/** Coordinates and elevation typed by hand, in a drawer closed by default. */
export function CoordinatesForm({ elevation, onMoved }: Props) {
  const observer = useAppStore((s) => s.observer);
  const units = useAppStore((s) => s.units);
  const key = `${observer.latitude},${observer.longitude},${units}`;
  return (
    <details className={styles.drawer}>
      <summary>
        <IconCoordinates />
        Coordinates
      </summary>
      <div className={styles.body}>
        <CoordinateFields
          key={key}
          observer={observer}
          elevation={elevation}
          units={units}
          onMoved={onMoved}
        />
      </div>
    </details>
  );
}
