import { useAppStore } from '../../app/store';
import { formatPercent, phaseLabel } from '../shared/format';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';

/** The Moon's phase as the observer's hemisphere sees it, named for screen readers. */
export function MoonPhaseDisk() {
  const southern = useAppStore((s) => s.observer.latitude < 0);
  const { illuminatedFraction, waxing, phaseName } = useMoonSky().illumination;
  return (
    <PhaseDisk
      illuminatedFraction={illuminatedFraction}
      waxing={waxing}
      southernHemisphere={southern}
      label={`${phaseLabel(phaseName)}, ${formatPercent(illuminatedFraction)} lit`}
    />
  );
}
