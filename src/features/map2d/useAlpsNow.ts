import { useAppStore } from '../../app/store';
import {
  bestAlignment,
  CLOSENESS_DEG,
  summitsAround,
  type SkyDirection,
} from '../../core/alps/alignment';
import type { DaySummit } from '../../core/alps/types';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';

const NONE: readonly DaySummit[] = [];
// Shared by every reader (the map and its key): computed once per instant.
const aroundOf = memoizeLast((moon: SkyDirection, summits: readonly DaySummit[], deg: number) =>
  summitsAround(moon, summits, deg),
);
const bestOf = memoizeLast(bestAlignment);

/**
 * The Alps alignments at the current instant: the day's summits, those the Moon is around now
 * (nearest first) and the best still to come that day. Empty unless the alignments are ready.
 */
export function useAlpsNow() {
  const alps = useAppStore((s) => s.alps);
  const aroundDeg = useAppStore((s) => CLOSENESS_DEG[s.alpsCloseness]);
  const { instant, position } = useMoonSky();
  const summits = alps.status === 'ready' ? alps.summits : NONE;
  return {
    status: alps.status,
    summits,
    around: aroundOf(position, summits, aroundDeg),
    best: bestOf(summits, instant),
  };
}
