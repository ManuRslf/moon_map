import { useRef, useState, type SubmitEvent } from 'react';
import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import type { GeocodingProvider, Place } from '../../providers/geocoding/GeocodingProvider';
import { describeError, isAbort } from '../shared/describeError';
import { IconSearch } from '../shared/icons';
import { lookUpElevation } from '../shared/lookUpElevation';
import { IconButton } from '../shared/Tip';
import styles from './PlaceSearch.module.css';

type SearchState =
  | { kind: 'idle' }
  | { kind: 'searching' }
  | { kind: 'results'; query: string; places: Place[] }
  | { kind: 'error'; message: string };

interface Props {
  geocoder: GeocodingProvider;
  elevation: ElevationProvider;
}

function statusText(state: SearchState): string {
  switch (state.kind) {
    case 'idle':
      return '';
    case 'searching':
      return 'Searching…';
    case 'results':
      return state.places.length
        ? `${state.places.length} ${state.places.length === 1 ? 'place' : 'places'} found. Pick one.`
        : `No places found for “${state.query}”. Try another spelling, or enter coordinates under Manual location.`;
    case 'error':
      return state.message;
  }
}

/**
 * Free-text place search. Runs on submit only: one request per search, never per keystroke.
 * The search button is an icon with a tooltip, so the field keeps the row's width.
 */
export function PlaceSearch({ geocoder, elevation }: Props) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const pending = useRef<AbortController | null>(null);

  async function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState({ kind: 'searching' });
    try {
      const places = await geocoder.search(query, controller.signal);
      setState({ kind: 'results', query: query.trim(), places });
    } catch (error) {
      if (isAbort(error)) return;
      setState({
        kind: 'error',
        message: describeError(error, 'place search', 'enter coordinates under Manual location'),
      });
    }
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
  }

  return (
    <form role="search" className={styles.form} onSubmit={(e) => void search(e)}>
      <label htmlFor="place-query" className={styles.label}>
        Find a place
      </label>
      <div className={styles.row}>
        <input
          id="place-query"
          name="place"
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="City, village or mountain…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={styles.input}
        />
        <IconButton label="Search" type="submit" disabled={state.kind === 'searching'}>
          <IconSearch />
        </IconButton>
      </div>
      <p className={styles.status} aria-live="polite">
        {statusText(state)}
      </p>
      {state.kind === 'results' && state.places.length > 0 ? (
        <>
          <ul className={styles.results} aria-label="Matching places">
            {state.places.map((place) => (
              <li key={`${place.label}|${place.latitude}|${place.longitude}`}>
                <button type="button" className={styles.result} onClick={() => choose(place)}>
                  <span className={styles.resultName}>{place.name}</span>
                  <span className={styles.resultDetail}>{place.detail}</span>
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
      ) : null}
    </form>
  );
}
