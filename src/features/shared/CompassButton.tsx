import { useAppStore } from '../../app/store';
import { useHasTouch } from '../../app/useIsTabletUp';
import { toggleCompass } from './compass';
import { IconCompass } from './icons';
import { IconButton } from './Tip';

/** The compass on/off button, on touch screens only (computers have no compass). */
export function CompassButton({
  label,
  className,
  beforeOff,
}: {
  label: string;
  className?: string | undefined;
  /** Called just before the button turns the compass off. */
  beforeOff?: (() => void) | undefined;
}) {
  const hasTouch = useHasTouch();
  const on = useAppStore((s) => s.compass.status === 'on' || s.compass.status === 'waiting');
  if (!hasTouch) return null;
  return (
    <IconButton
      label={label}
      className={className}
      aria-pressed={on}
      onClick={() => {
        if (on) beforeOff?.();
        toggleCompass();
      }}
    >
      <IconCompass />
    </IconButton>
  );
}
