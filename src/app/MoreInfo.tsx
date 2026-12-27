import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconInfo } from '../features/shared/icons';
import { useVerdict } from '../features/verdict/useVerdict';
import { VerdictPicture } from '../features/verdict/VerdictPicture';
import { showMoonCard } from './moonCardFocus';
import styles from './MoreInfo.module.css';
import { MOON_CARD_ID, MORE_INFO_ID } from './panels';
import { useAppStore } from './store';
import { useIsCompact } from './useIsTabletUp';

const PLAIN = (
  <>
    <IconInfo />
    More info
  </>
);

/** The button's face with the verdict on it: its picture, and its headline for a screen reader. */
function WithVerdict() {
  const { outlook, picture, headline } = useVerdict();
  return (
    <>
      <span className={styles.picture}>
        <VerdictPicture outlook={outlook} {...picture} />
      </span>
      More info
      <span className="visually-hidden">{headline}</span>
    </>
  );
}

/**
 * On a phone, upright or sideways, the map comes alone: this button at the bottom right brings the
 * Moon card, with the verdict, and focus moves to it. It carries the verdict's picture, so the answer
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
      aria-controls={MOON_CARD_ID}
      onClick={showMoonCard}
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
