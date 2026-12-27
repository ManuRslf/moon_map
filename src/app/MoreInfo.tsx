import { ComputeBoundary } from '../features/shared/ComputeBoundary';
import { IconInfo } from '../features/shared/icons';
import { useVerdict } from '../features/verdict/useVerdict';
import { VerdictPicture } from '../features/verdict/VerdictPicture';
import { CARD_IDS, openInfo } from './cards';
import styles from './MoreInfo.module.css';
import { Resting } from './Resting';
import { useAppStore } from './store';
import { useButtonSize } from './useButtonSize';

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
 * At the bottom right of the map, on every screen: grows into the Moon card, with the verdict and the
 * graph of the day, and focus moves there. It carries the verdict's picture, so the answer is on
 * the map already. The map's credits leave it its corner (MapCredits.module.css).
 */
export function MoreInfo() {
  const open = useAppStore((s) => s.openCard === 'info');
  const showVerdict = useAppStore((s) => s.showVerdict);
  const size = useButtonSize('info');
  return (
    <button
      ref={size}
      id={CARD_IDS.info.button}
      type="button"
      className={styles.button}
      hidden={open}
      aria-controls={CARD_IDS.info.card}
      onClick={openInfo}
    >
      <span className={styles.glass} />
      {/* Its face stays while it fades out: the card grows from a button of this size. */}
      <Resting shown={!open}>
        {showVerdict ? (
          <ComputeBoundary fallback={PLAIN}>
            <WithVerdict />
          </ComputeBoundary>
        ) : (
          PLAIN
        )}
      </Resting>
    </button>
  );
}
