import { useAppStore } from '../../app/store';
import { viewingQuality, type PoorReason, type ViewingQuality } from '../../core/astro/viewing';
import { ComputeBoundary } from '../shared/ComputeBoundary';
import controls from '../shared/controls.module.css';
import {
  directionWord,
  formatClock,
  formatDegrees,
  formatPercent,
  formatShortDate,
} from '../shared/format';
import { GlassPanel } from '../shared/GlassPanel';
import { IconInfo, IconTry } from '../shared/icons';
import { useMoonSky } from '../shared/moonSky';
import { Term } from '../shared/Tip';
import { cachedNextGoodTime } from './verdict';
import styles from './Verdict.module.css';

const QUALITY_WORD: Record<Exclude<ViewingQuality['quality'], 'poor'>, string> = {
  great: 'Great',
  good: 'Good',
};

/** The verdict now, from the shared sky. */
function useVerdict() {
  const { position, illumination, sunAltitudeDeg } = useMoonSky();
  const verdict = viewingQuality({
    moonAltitudeDeg: position.altitudeDeg,
    illuminatedFraction: illumination.illuminatedFraction,
    sunAltitudeDeg,
  });
  return { verdict, position, fraction: illumination.illuminatedFraction };
}

// Whole degrees and percent: a sentence, not a readout (the Moon panel has the decimals).
const degrees = (value: number) => formatDegrees(value, 0);
const percent = (fraction: number) => formatPercent(fraction, 0);

/** One decimal here: rounded, 4.6° would read "only 5°", the very limit it fails. */
function poorText(reason: PoorReason, altitudeDeg: number, fraction: number): string {
  switch (reason) {
    case 'below':
      return 'it is below the horizon';
    case 'low':
      return `it is only ${formatDegrees(altitudeDeg)} above the horizon`;
    case 'thin':
      return `it is only ${formatPercent(fraction)} lit`;
  }
}

/** "Wed 23 Dec 2026, 18:00" with a calendar icon: jumps to the next good time. */
function TryLater() {
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const { timeZone } = useMoonSky();
  const next = cachedNextGoodTime(observer, instant, refraction)?.time;
  if (!next) return <> No good time in the next 30 days.</>;
  const when = `${formatShortDate(next, timeZone)}, ${formatClock(next, timeZone)}`;
  return (
    <>
      {' '}
      <button
        type="button"
        className={`${controls.button} ${styles.try}`}
        aria-label={`Try ${when}`}
        onClick={() => useAppStore.getState().setInstant(next)}
      >
        <IconTry />
        {when}
      </button>
    </>
  );
}

function VerdictLine() {
  const { verdict, position, fraction } = useVerdict();
  const where = `${degrees(position.altitudeDeg)} up in the ${directionWord(position.azimuthDeg)}`;
  let line: string;
  if (verdict.quality === 'poor') {
    line = `Poor time to see the Moon: ${poorText(verdict.reason, position.altitudeDeg, fraction)}.`;
  } else if (verdict.sky === 'day') {
    line = `The Moon is up in daylight, ${where}: pale but visible.`;
  } else {
    const when = verdict.sky === 'night' ? 'night' : 'time';
    line = `${QUALITY_WORD[verdict.quality]} ${when} to see the Moon: ${where}, ${percent(fraction)} lit.`;
  }
  return (
    <p className={verdict.quality === 'poor' ? styles.poor : styles.line} data-testid="verdict">
      {line}
      {verdict.quality === 'poor' ? <TryLater /> : null}
    </p>
  );
}

/**
 * One plain-language line, always shown: is now a good time to see the Moon, and if not, when?
 * The weather caveat waits behind an info icon.
 */
export function Verdict({ className }: { className?: string | undefined }) {
  return (
    <GlassPanel
      as="section"
      aria-label="Viewing verdict"
      className={className ? `${styles.strip} ${className}` : styles.strip}
    >
      <ComputeBoundary>
        <VerdictLine />
      </ComputeBoundary>
      <span className={styles.info}>
        <Term tip="Clouds are not included yet: the weather forecast comes later.">
          <IconInfo />
          <span className="visually-hidden">Weather</span>
        </Term>
      </span>
    </GlassPanel>
  );
}
