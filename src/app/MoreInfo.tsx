import { flushSync } from 'react-dom';
import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconInfo } from '../features/shared/icons';
import { useVerdict } from '../features/verdict/useVerdict';
import { VerdictArrow } from '../features/verdict/VerdictArrow';
import styles from './MoreInfo.module.css';
import { useAppStore } from './store';
import { useIsCompact } from './useIsTabletUp';

export const MORE_INFO_ID = 'more-info';

const PLAIN = (
  <>
    <IconInfo />
    More info
  </>
);

/** The button's face with the verdict on it: its arrow, and its headline for a screen reader. */
function WithVerdict() {
  const { outlook, headline } = useVerdict();
  return (
    <>
      <VerdictArrow outlook={outlook} />
      More info
      <span className="visually-hidden">{headline}</span>
    </>
  );
}

/**
 * On a phone, upright or sideways, the map comes alone: this button at the bottom right brings the
 * Moon card, with the verdict, and focus moves to it. It carries the verdict's arrow, so the answer
 * is on the map already. Hidden while the card or a pill's panel is
 * shown. The map's credits leave it its corner (MapCredits.module.css).
 */
export function MoreInfo() {
  const compact = useIsCompact();
  const shown = useAppStore((s) => !s.moonInfoOpen && s.openPanel === null);
  const showVerdict = useAppStore((s) => s.showVerdict);
  const visible = compact && shown;
  return (
    <button
      id={MORE_INFO_ID}
      type="button"
      className={styles.button}
      hidden={!visible}
      aria-controls="moon-card"
      onClick={() => {
        flushSync(() => {
          useAppStore.getState().setMoonInfoOpen(true);
        });
        document.getElementById('moon-card')?.focus();
      }}
    >
      {visible && showVerdict ? (
        <ComputeBoundary fallback={PLAIN}>
          <WithVerdict />
        </ComputeBoundary>
      ) : (
        PLAIN
      )}
    </button>
  );
}
