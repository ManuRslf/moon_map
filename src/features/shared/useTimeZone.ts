import { useMemo } from 'react';
import { useAppStore } from '../../app/store';
import { timeZoneAt } from '../../core/time/zone';

/** IANA time zone of the current observer: the one place features derive it from. */
export function useTimeZone(): string {
  const latitude = useAppStore((s) => s.observer.latitude);
  const longitude = useAppStore((s) => s.observer.longitude);
  return useMemo(() => timeZoneAt(latitude, longitude), [latitude, longitude]);
}
