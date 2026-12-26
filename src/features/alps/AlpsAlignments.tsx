import { useEffect } from 'react';
import { useAppStore, type AppStore } from '../../app/store';
import { CLOSENESS_DEG } from '../../core/alps/alignment';
import { localDayBounds, timeZoneAt } from '../../core/time/zone';
import type { TerrainProvider } from '../../providers/terrain/TerrainProvider';
import { memoizeLast } from '../shared/memoizeLast';
import { createAlpsEngine } from './alpsEngine';
import { ALPS_CELLS } from './cells';
import { createWorkerCompute } from './workerProtocol';

/** The mountains wait this long for the map at most: it may never come. */
const MAP_WAIT_MS = 10_000;

/**
 * Keeps `alps` in the store up to date: feeds the engine the switch, the place, the refraction,
 * the local day and the closeness. Renders nothing. Listens to the store outside rendering, so
 * scrubbing the time re-renders nothing here; the engine ignores inputs that changed nothing.
 * Starts once the map is drawn: its summits and heights are half a megabyte the Moon can do without.
 */
export function AlpsAlignments({ terrain }: { terrain: TerrainProvider }) {
  useEffect(() => {
    const engine = createAlpsEngine({
      terrain,
      cells: ALPS_CELLS,
      compute: () =>
        createWorkerCompute(
          new Worker(new URL('./alps.worker.ts', import.meta.url), { type: 'module' }),
        ),
      onState: (alps) => {
        useAppStore.getState().setAlps(alps);
      },
    });
    // The time zone follows the place; the day is recomputed only when the instant leaves it.
    const zoneAt = memoizeLast(timeZoneAt);
    let zone = '';
    let day: { start: Date; end: Date } | undefined;
    let waiting = true;
    const feed = (s: AppStore) => {
      if (waiting && !s.mapDrawn) return;
      waiting = false;
      const here = zoneAt(s.observer.latitude, s.observer.longitude);
      if (here !== zone) {
        zone = here;
        day = undefined;
      }
      if (!day || s.instant < day.start || s.instant >= day.end) {
        day = localDayBounds(s.instant, zone);
      }
      engine.update({
        on: s.alpsAlignments,
        observer: s.observer,
        refraction: s.refraction,
        day,
        aroundDeg: CLOSENESS_DEG[s.alpsCloseness],
      });
    };
    feed(useAppStore.getState());
    const unsubscribe = useAppStore.subscribe(feed);
    const timer = setTimeout(() => {
      waiting = false;
      feed(useAppStore.getState());
    }, MAP_WAIT_MS);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      engine.dispose();
    };
  }, [terrain]);
  return null;
}
