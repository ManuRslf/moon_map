import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { otherPlaces } from '../../app/recentPlaces';
import { useHasTouch, useIsCompact } from '../../app/screen';
import { useAppStore } from '../../app/store';
import type { Place as StoredPlace } from '../../app/urlState';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { GeocodingProvider, Place } from '../../providers/geocoding/GeocodingProvider';
import { describeError, isAbort } from '../shared/describeError';
import { IconClose, IconLocate, IconRecent, IconSearch } from '../shared/icons';
import { canLocate, locate } from '../shared/locate';
import { lookUpElevation } from '../shared/lookUpElevation';
import { IconButton } from '../shared/Tip';
import { CoordinatesForm } from './CoordinatesForm';
import styles from './PlaceCard.module.css';

type SearchState =
  | { kind: 'idle' }
  | { kind: 'searching' }
  | { kind: 'results'; places: Place[] }
  | { kind: 'error'; message: string };

const NOTHING_FOUND = 'No place found. Try another spelling, or enter its coordinates.';

interface Props {
  geocoder: GeocodingProvider;
  elevation: ElevationProvider;
  /** A place is chosen: the map is what one looks at next. */
  onClose: () => void;
}

/** "Paris" and "France" of "Paris, Île-de-France, France", for a short row. */
function shortName({ placeName }: StoredPlace): { name: string; detail: string } {
  const [name = '', ...rest] = (placeName ?? '').split(', ');
  return { name, detail: rest.at(-1) ?? '' };
}

/** The last places chosen by name, but for the one shown now: a tap goes back there. */
function RecentPlaces({ elevation, onClose }: Omit<Props, 'geocoder'>) {
  const now = useAppStore(
    useShallow(({ observer, elevationKnown, placeName, placeChosen }) => ({
      observer,
      elevationKnown,
      placeName,
      placeChosen,
    })),
  );
  const recent = useAppStore((s) => s.recentPlaces);
  function choose({ observer, placeName, elevationKnown }: StoredPlace) {
    useAppStore.getState().setObserver(observer, placeName, { elevationKnown });
    if (!elevationKnown) void lookUpElevation(elevation);
    onClose();
  }
  return otherPlaces(recent, now).map((place) => {
    const { name, detail } = shortName(place);
    return (
      <li key={`${name}|${String(place.observer.latitude)}|${String(place.observer.longitude)}`}>
        <button type="button" className={styles.row} onClick={() => choose(place)}>
          <IconRecent />
          <span className={styles.name}>{name}</span>
          <span className={styles.detail}>{detail}</span>
        </button>
      </li>
    );
  });
}

/**
 * Where to look from: the search, right where the place's name was (its pin stays beside the field, and
 * turns into the loading Moon while something is looked for); under it where one is, the last
 * places, and coordinates. The search runs on submit only: one request each, never per keystroke.
 */
export function PlaceCard({ geocoder, elevation, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const [locating, setLocating] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const touch = useHasTouch();
  const compact = useIsCompact();
  // Closed meanwhile: nobody waits for the answer any more.
  useEffect(() => () => pending.current?.abort(), []);

  async function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim() === '') return;
    // On a tablet the places found are above the field: its keyboard would leave them little room.
    if (touch && !compact) field.current?.blur();
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { setFindingPlace } = useAppStore.getState();
    setState({ kind: 'searching' });
    setFindingPlace(true);
    try {
      const places = await geocoder.search(query, controller.signal);
      setState({ kind: 'results', places });
    } catch (error) {
      // Another search has taken over.
      if (pending.current !== controller) return;
      setState(
        isAbort(error)
          ? { kind: 'idle' }
          : {
              kind: 'error',
              message: describeError(error, 'place search', 'enter coordinates below'),
            },
      );
    }
    setFindingPlace(false);
  }

  function choose(place: Place) {
    useAppStore
      .getState()
      .setObserver(
        { latitude: place.latitude, longitude: place.longitude, elevationM: 0 },
        place.label,
        { elevationKnown: false },
      );
    setState({ kind: 'idle' });
    setQuery('');
    void lookUpElevation(elevation);
    onClose();
  }

  async function goWhereIAm() {
    setLocating(true);
    const message = await locate(elevation);
    setLocating(false);
    setState(message ? { kind: 'error', message } : { kind: 'idle' });
    if (!message) onClose();
  }

  const results = state.kind === 'results' ? state.places : [];
  const said =
    state.kind === 'searching'
      ? 'Searching…'
      : locating
        ? 'Finding your location…'
        : results.length > 0
          ? `${String(results.length)} ${results.length === 1 ? 'place' : 'places'} found`
          : '';
  const problem =
    state.kind === 'error'
      ? state.message
      : state.kind === 'results' && results.length === 0
        ? NOTHING_FOUND
        : '';

  return (
    <div className={styles.card}>
      <form role="search" className={styles.search} onSubmit={(e) => void search(e)}>
        <input
          ref={field}
          id="place-query"
          name="place"
          type="search"
          aria-label="Find a place"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="City, village or mountain"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            // Emptied: back to the places at hand.
            if (e.target.value !== '') return;
            pending.current?.abort();
            setState({ kind: 'idle' });
          }}
          className={styles.input}
        />
        {query.trim() ? (
          <IconButton label="Search" type="submit" disabled={state.kind === 'searching'}>
            <IconSearch />
          </IconButton>
        ) : null}
        <IconButton label="Close" onClick={onClose}>
          <IconClose />
        </IconButton>
      </form>
      <p className="visually-hidden" aria-live="polite">
        {said}
      </p>
      <p className={styles.problem} aria-live="polite">
        {problem}
      </p>
      <div className={styles.list}>
        {results.length > 0 ? (
          <>
            <ul aria-label="Matching places">
              {results.map((place) => (
                <li key={`${place.label}|${String(place.latitude)}|${String(place.longitude)}`}>
                  <button type="button" className={styles.result} onClick={() => choose(place)}>
                    <span className={styles.name}>{place.name}</span>
                    <span className={styles.detail}>{place.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
            {/* GeoNames data appears here, so its credit does too (the rest are in About). */}
            <p className={styles.credit}>
              Places from <a href="https://www.geonames.org/">GeoNames</a> (
              <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), via{' '}
              <a href="https://open-meteo.com/">Open-Meteo</a>
            </p>
          </>
        ) : (
          <ul aria-label="Places at hand">
            {canLocate ? (
              <li>
                <button
                  type="button"
                  className={styles.row}
                  disabled={locating}
                  onClick={() => void goWhereIAm()}
                >
                  <IconLocate />
                  <span className={styles.name}>Where I am</span>
                </button>
              </li>
            ) : null}
            <RecentPlaces elevation={elevation} onClose={onClose} />
          </ul>
        )}
        <CoordinatesForm elevation={elevation} onMoved={onClose} />
      </div>
    </div>
  );
}
