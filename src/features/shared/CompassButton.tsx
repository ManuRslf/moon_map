import { useAppStore } from '../../app/store';
import { useHasTouch } from '../../app/useIsTabletUp';
import { toggleCompass } from './compass';
import { IconCompass } from './icons';
import { IconButton } from './Tip';

/** The compass on/off button, on touch screens only (computers have no compass). */
export function CompassButton({
  label,
  className,
}: {
  label: string;
  className?: string | undefined;
}) {
  const hasTouch = useHasTouch();
  const on = useAppStore((s) => s.compass.status === 'on' || s.compass.status === 'waiting');
  if (!hasTouch) return null;
  return (
    <IconButton label={label} className={className} aria-pressed={on} onClick={toggleCompass}>
      <IconCompass />
    </IconButton>
  );
}
