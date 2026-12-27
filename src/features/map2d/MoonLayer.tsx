import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../app/store';
import { geodesicDestination } from '../../core/geo/geodesic';
import { onMercatorMap } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import { formatPercent, phaseLabel } from '../shared/format';
import { HiddenMoon } from '../shared/HiddenMoon';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';
import { eventDirections, moonDirection, type Direction } from './directions';
import { EventLabel } from './EventLabel';
import { WORLD_PX } from './flatProjection';
import type { Rect } from './freeRect';
import { HANDLE_PX, timeBox } from './handleBox';
import { boxAround, layOut, ringPx, type Size } from './labelLayout';
import { directionLine, toFeatureCollection } from './mapData';
import { MapMarker } from './MapMarker';
import { DIRECTIONS_SOURCE } from './mapStyle';
import { startMoonGlide, useMoonGlide } from './moonGlide';
import { MoonHandle } from './MoonHandle';
import { MoonLine } from './MoonLine';
import styles from './MoonMap.module.css';
import { useAlpsNow } from './useAlpsNow';
import type { MapView } from './useMapView';
import { useSize } from './useSize';

/** The Moon's disk and the place's ring with its halo (MoonMap.module.css), px. */
const MOON_PX = 44;
const PLACE_PX = 26;
/** Where else on its line a label may go, as shares of the Moon's distance. */
const LABEL_PLACES = [1, 0.75, 1.3, 1.6, 0.5, 2, 2.5];
/** The Moon comes this much closer to the place at a time where it has no room, px. */
const MOON_STEP = 4;
const MOON_NEAREST = 36;
/** A summit's name sits this far above its point (.summit), px. */
const SUMMIT_RISE = 22;

const EQUATOR_KM = 40_075.017;

const square = (side: number): Size => ({ width: side, height: side });

/** The middle of each label: on its line, and moved a little from there. Null: no room for it. */
type LabelSpot = { at: GeoPoint; shift: number; lift: number } | null;

interface LayoutInput {
  observer: GeoPoint;
  moonDeg: number;
  moonPx: number;
  events: readonly Direction[];
  sizes: Partial<Record<string, Size>>;
  /** The time written beside the Moon while it can be dragged. */
  withTime: boolean;
  summit: { at: GeoPoint; size: Size } | null;
}

/**
 * Where the Moon and the labels go in the free part of the map: each on its line from the place,
 * none under the page's buttons, none on top of another. The Moon first, then what comes next.
 */
function spots(view: MapView, input: LayoutInput): { moon: GeoPoint; events: LabelSpot[] } {
  const { observer, events, sizes } = input;
  const { free, zoom } = view;
  const project = (at: GeoPoint) => view.project(at, observer);
  const centre = project(observer);
  const ring = ringPx(centre, free);
  const kmPerPx =
    (EQUATOR_KM * Math.cos((observer.latitude * Math.PI) / 180)) / (WORLD_PX * 2 ** zoom);
  const along = (azimuthDeg: number, px: number) =>
    geodesicDestination(observer, azimuthDeg, px * kmPerPx);

  const taken: Rect[] = [...view.over, boxAround(centre, square(PLACE_PX))];
  if (input.summit) {
    const { x, y } = project(input.summit.at);
    const { size } = input.summit;
    taken.push(boxAround({ x, y: y - SUMMIT_RISE - size.height / 2 }, size));
  }

  const moonSpots: GeoPoint[] = [];
  for (let px = ring; px >= Math.min(ring, MOON_NEAREST); px -= MOON_STEP) {
    moonSpots.push(along(input.moonDeg, px));
  }
  const moonSize = square(input.moonPx);
  const [moonPlaced] = layOut(free, taken, [
    { size: moonSize, places: moonSpots.map(project), onLine: true },
  ]);
  const moon = moonSpots[moonPlaced?.index ?? 0] ?? observer;
  const moonAt = project(moon);
  taken.push(boxAround(moonAt, moonSize));
  if (input.withTime) taken.push(timeBox(moonAt, free));

  const eventSpots = events.map(({ azimuthDeg }) =>
    LABEL_PLACES.map((share) => along(azimuthDeg, share * ring)),
  );
  const placed = layOut(
    free,
    taken,
    events.map(({ label }, i) => ({
      size: sizes[label] ?? { width: 0, height: 0 },
      places: (eventSpots[i] ?? []).map(project),
    })),
  );
  return {
    moon,
    events: events.map(({ label }, i) => {
      const got = placed[i];
      const at = got && eventSpots[i]?.[got.index];
      return at && sizes[label] ? { at, shift: got.shift, lift: got.lift } : null;
    }),
  };
}

interface Props {
  map: MapLibreMap;
  /** How far to draw the lines: out of view. */
  lengthKm: number;
  view: MapView;
  movingMoon: boolean;
}

/** The Moon where it is now, its line from the place, and those of its next rise and set. */
export function MoonLayer({ map, lengthKm, view, movingMoon }: Props) {
  const place = useAppStore((s) => s.observer);
  // Everything drawn starts on the map, also from a pole.
  const observer = useMemo(() => onMercatorMap(place), [place]);
  const sky = useMoonSky();
  const [aroundNow] = useAlpsNow().around;
  const glideDeg = useMoonGlide();
  useEffect(() => startMoonGlide(), []);

  const moon = moonDirection(sky);
  const moonDeg = moon.azimuthDeg + glideDeg;
  const events = eventDirections(sky);

  useEffect(() => {
    const lines = events.map((event) => directionLine(observer, event, lengthKm));
    // Worker-side failures arrive as map `error` events, not as a rejected promise.
    void map.getSource<GeoJSONSource>(DIRECTIONS_SOURCE)?.setData(toFeatureCollection(lines));
  }, [map, observer, events, lengthKm]);

  const [sizes, setSizes] = useState<Partial<Record<string, Size>>>({});
  const [summitRef, summitSize] = useSize();
  const spot = useMemo(
    () =>
      spots(view, {
        observer,
        moonDeg,
        moonPx: movingMoon ? HANDLE_PX : MOON_PX,
        events,
        sizes,
        withTime: movingMoon,
        summit: aroundNow && summitSize ? { at: aroundNow, size: summitSize } : null,
      }),
    [view, observer, moonDeg, movingMoon, events, sizes, aroundNow, summitSize],
  );

  const { illuminatedFraction, waxing, phaseName } = sky.illumination;
  const disk = moon.aboveHorizon ? (
    <PhaseDisk
      illuminatedFraction={illuminatedFraction}
      waxing={waxing}
      southernHemisphere={observer.latitude < 0}
      label={`Moon: ${moon.label}, ${phaseLabel(phaseName)}, ${formatPercent(illuminatedFraction)} lit`}
    />
  ) : (
    <HiddenMoon label={`Moon: ${moon.label}, below the horizon`} />
  );
  return (
    <>
      {/* Before the labels, so that they lie over it. */}
      <MoonLine
        map={map}
        from={observer}
        azimuthDeg={moonDeg}
        aboveHorizon={moon.aboveHorizon}
        lengthKm={lengthKm}
      />
      {movingMoon ? (
        <MoonHandle map={map} at={spot.moon}>
          {disk}
        </MoonHandle>
      ) : (
        <MapMarker map={map} at={spot.moon} className={`${styles.passive} ${styles.phase}`}>
          {disk}
        </MapMarker>
      )}
      {events.map(({ kind, label }, i) => (
        <EventLabel
          key={label}
          map={map}
          kind={kind}
          text={label}
          at={spot.events[i]?.at ?? null}
          home={observer}
          shift={spot.events[i]?.shift ?? 0}
          lift={spot.events[i]?.lift ?? 0}
          onSize={(size) => setSizes((all) => ({ ...all, [label]: size }))}
        />
      ))}
      {aroundNow ? (
        <MapMarker
          key={`alps-${String(aroundNow.id)}`}
          map={map}
          at={aroundNow}
          className={styles.passive}
        >
          <span ref={summitRef} className={styles.summit}>
            {aroundNow.name}
            {aroundNow.visibility === 'borderline' ? (
              <span className={styles.summitNote}>may be hidden</span>
            ) : null}
          </span>
        </MapMarker>
      ) : null}
    </>
  );
}
