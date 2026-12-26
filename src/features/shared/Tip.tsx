import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from 'react';
import controls from './controls.module.css';
import { safeInsets } from './safeArea';
import styles from './Tip.module.css';

/** Hover this long before a tooltip opens: long enough not to flash while the pointer passes. */
const SHOW_DELAY_MS = 600;
/** Leaving the trigger closes after this grace, so the pointer can move onto the tooltip. */
const HIDE_GRACE_MS = 150;
const GAP = 8;
const VIEWPORT_MARGIN = 8;

interface Props {
  text: string;
  children: ReactNode;
  /**
   * A term: the wrapper itself is the focusable trigger and the tooltip is its accessible
   * description. Otherwise the child (an icon button) carries its own name, and the tooltip only
   * shows it to sighted users.
   */
  term: boolean;
}

/**
 * A tooltip in the top layer (Popover API): never clipped by a scrolling panel, and above the
 * Settings menu. Opens after a hover delay, at once on keyboard focus, or on tap
 * for terms; closes on leave, blur, Escape, scroll or a tap elsewhere.
 */
function Tooltip({ text, children, term }: Props) {
  const id = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const whileOpen = useRef<AbortController | null>(null);
  const lastPointer = useRef('mouse');

  const isOpen = () => tip.current?.matches(':popover-open') ?? false;

  function close() {
    window.clearTimeout(timer.current);
    whileOpen.current?.abort();
    whileOpen.current = null;
    if (isOpen()) tip.current?.hidePopover();
  }

  function open() {
    window.clearTimeout(timer.current);
    const a = anchor.current;
    const t = tip.current;
    if (!a || !t || isOpen()) return;
    t.showPopover();
    // Above the trigger, or below it near the top edge; always inside the viewport. A button's
    // wrapper has no box of its own (display: contents): measure the button.
    const r = (term ? a : (a.firstElementChild ?? a)).getBoundingClientRect();
    const above = r.top - GAP - t.offsetHeight;
    const safe = safeInsets();
    const minLeft = Math.max(VIEWPORT_MARGIN, safe.left);
    const maxLeft = window.innerWidth - t.offsetWidth - Math.max(VIEWPORT_MARGIN, safe.right);
    const left = r.left + r.width / 2 - t.offsetWidth / 2;
    t.style.top = `${above >= Math.max(VIEWPORT_MARGIN, safe.top) ? above : r.bottom + GAP}px`;
    t.style.left = `${Math.max(minLeft, Math.min(left, maxLeft))}px`;

    const controller = new AbortController();
    whileOpen.current = controller;
    const options = { capture: true, signal: controller.signal };
    window.addEventListener('scroll', close, options);
    window.addEventListener('resize', close, options);
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!a.contains(e.target as Node)) close();
      },
      options,
    );
  }

  const later = (action: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(action, ms);
  };

  // Unmounted while open (e.g. a panel collapsing): drop the timer and the window listeners.
  const onUnmount = useEffectEvent(close);
  useEffect(() => () => onUnmount(), []);

  const hoverable = (e: PointerEvent) => e.pointerType !== 'touch';

  return (
    <span
      ref={anchor}
      className={term ? styles.term : styles.wrap}
      tabIndex={term ? 0 : undefined}
      aria-describedby={term ? id : undefined}
      onPointerDown={(e) => {
        lastPointer.current = e.pointerType;
      }}
      onPointerEnter={(e) => {
        if (hoverable(e)) later(open, isOpen() ? 0 : SHOW_DELAY_MS);
      }}
      onPointerLeave={(e) => {
        if (hoverable(e)) later(close, HIDE_GRACE_MS);
      }}
      onFocus={(e) => {
        // On the next task: focus can arrive in the middle of another popover's opening or
        // closing (Esc on the Settings menu hands focus back to the gear), and a popover can't
        // be shown during that.
        if (e.target.matches(':focus-visible')) later(open, 0);
      }}
      onBlur={close}
      onClick={() => {
        // A button's tooltip has done its job once it is pressed (it would cover what opens);
        // a term's opens and closes on tap.
        if (!term) close();
        else if (lastPointer.current === 'touch') {
          if (isOpen()) close();
          else open();
        }
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !isOpen()) return;
        // Close the tooltip only, not the panel or menu around it.
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      {children}
      <span
        ref={tip}
        id={id}
        popover="manual"
        role="tooltip"
        aria-hidden={term ? undefined : true}
        className={styles.tip}
      >
        {text}
      </span>
    </span>
  );
}

/** An icon button (or any named control) with a hover tooltip showing its name. */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip text={text} term={false}>
      {children}
    </Tooltip>
  );
}

/** An icon-only button: `label` is both its accessible name and its tooltip. */
export function IconButton({
  label,
  type = 'button',
  className = controls.iconButton,
  ...rest
}: Omit<ComponentProps<'button'>, 'aria-label'> & { label: string }) {
  return (
    <Tip text={label}>
      <button type={type} className={className} aria-label={label} {...rest} />
    </Tip>
  );
}

/** A technical term: dotted underline, focusable, with a short definition as its tooltip. */
export function Term({ tip, children }: { tip: string; children: ReactNode }) {
  return (
    <Tooltip text={tip} term>
      {children}
    </Tooltip>
  );
}
