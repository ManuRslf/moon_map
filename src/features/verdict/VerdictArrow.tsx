import type { Outlook } from '../../core/weather/verdict';
import { IconDown, IconSide, IconUp } from '../shared/icons';
import styles from './VerdictArrow.module.css';

const ICONS: Record<Outlook, typeof IconUp> = { up: IconUp, side: IconSide, down: IconDown };

/** The verdict at a glance: its shape differs as well as its colour. Its words go beside it. */
export function VerdictArrow({ outlook }: { outlook: Outlook }) {
  const Icon = ICONS[outlook];
  return (
    <span className={`${styles.arrow} ${styles[outlook] ?? ''}`} data-outlook={outlook}>
      <Icon />
    </span>
  );
}
