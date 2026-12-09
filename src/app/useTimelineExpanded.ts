import { useAppStore } from './store';
import { useIsTabletUp } from './useIsTabletUp';

/** Expanded only from tablets up: on phones the settings sheet is already full width. */
export function useTimelineExpanded(): boolean {
  const expanded = useAppStore((s) => s.timelineExpanded);
  return useIsTabletUp() && expanded;
}
