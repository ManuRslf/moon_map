import type { HTMLAttributes } from 'react';
import styles from './GlassPanel.module.css';

interface Props extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  /** "card": a lighter fill, card corners; "overlay": a stronger fill, for what holds controls. */
  variant?: 'card' | 'overlay';
}

/** The one glass surface: every panel and card uses it, so the recipe lives in one place. */
export function GlassPanel({ as: Element = 'div', variant = 'card', className, ...rest }: Props) {
  const classes = [styles.glass, styles[variant], className].filter(Boolean).join(' ');
  return <Element className={classes} {...rest} />;
}
