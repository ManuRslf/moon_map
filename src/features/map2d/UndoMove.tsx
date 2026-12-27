import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../app/store';
import type { ElevationProvider } from '../../providers/elevation/ElevationProvider';
import { IconUndo } from '../shared/icons';
import { lookUpElevation } from '../shared/lookUpElevation';
import { directions, southIsFreer } from './directions';
import { useMoonSky } from '../shared/moonSky';
import { freeRect } from './freeRect';
import { MapMarker } from './MapMarker';
import styles from './MoonMap.module.css';
import { slideLabel } from './slideLabel';
import undoStyles from './UndoMove.module.css';

/** How long the offer stays; it waits while the pointer or the focus is on it. */
const OFFER_MS = 8_000;
/** From the middle of the place's marker to the button (UndoMove.module.css), px. */
const GAP = 20;

interface Props {
  map: MapLibreMap;
  elevation: ElevationProvider;
}

function Offer({ map, elevation }: Props) {
  const movedFrom = useAppStore((s) => s.movedFrom);
  const observer = useAppStore((s) => s.observer);
  const sky = useMoonSky();
  const mapBearing = useAppStore((s) => s.mapBearing);
  const [held, setHeld] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (held) return;
    // Again from the start at every move.
    const timer = setTimeout(() => useAppStore.getState().forgetMove(), OFFER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [movedFrom, held]);

  // On the side of the place its lines leave free, unless the screen ends there.
  const belowIsFreer = southIsFreer(directions(sky).map((line) => line.azimuthDeg - mapBearing));
  // Not a layout effect: the marker joins the page in its own effect, and has no size before.
  useEffect(() => {
    const place = () => {
      if (!button.current) return;
      const { y } = map.project([observer.longitude, observer.latitude]);
      const { top, bottom } = freeRect(map);
      const room = GAP + button.current.offsetHeight;
      const below = belowIsFreer ? y + room <= bottom : y - room < top;
      button.current.toggleAttribute('data-below', below);
      slideLabel(map, observer, button.current);
    };
    place();
    map.on('moveend', place);
    return () => {
      map.off('moveend', place);
    };
  }, [map, observer, belowIsFreer]);

  const undo = () => {
    // The button is about to go: the keyboard stays on the map.
    map.getCanvas().focus({ preventScroll: true });
    useAppStore.getState().undoMove();
    // Moved before the first place's height had arrived: ask again.
    if (!useAppStore.getState().elevationKnown) void lookUpElevation(elevation);
  };

  return (
    <MapMarker map={map} at={observer} className={styles.passive}>
      <button
        ref={button}
        type="button"
        className={undoStyles.undo}
        onClick={undo}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <IconUndo />
        Undo
      </button>
    </MapMarker>
  );
}

/**
 * After a click on the map or a drag of the marker moved the place: a few seconds to take it back,
 * right where it landed.
 */
export function UndoMove(props: Props) {
  const moved = useAppStore((s) => s.movedFrom !== null);
  return (
    <>
      {/* Always there: screen readers announce what appears in it. */}
      <p className="visually-hidden" role="status">
        {moved ? 'Place moved' : ''}
      </p>
      {moved ? <Offer {...props} /> : null}
    </>
  );
}
