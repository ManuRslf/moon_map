import { Component, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import styles from './Card.module.css';
import { GlassPanel } from './GlassPanel';

const COMPUTE_FAILED = "Couldn't compute this for that place and time. Try another date or place.";

class CardBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? (
      <p className={styles.error}>{COMPUTE_FAILED}</p>
    ) : (
      this.props.children
    );
  }
}

interface Props {
  headingId: string;
  heading: ReactNode;
  className?: string | undefined;
  children: ReactNode;
}

/**
 * A glass card with its heading. The content renders inside an error boundary that starts over
 * whenever the place, time or refraction change, so one failed computation never sticks.
 */
export function Card({ headingId, heading, className, children }: Props) {
  const { latitude, longitude } = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const inputs = `${latitude},${longitude},${instant.getTime()},${refraction}`;
  return (
    <GlassPanel
      as="article"
      aria-labelledby={headingId}
      className={className ? `${styles.card} ${className}` : styles.card}
    >
      <h2 id={headingId} className={styles.heading}>
        {heading}
      </h2>
      <CardBoundary key={inputs}>{children}</CardBoundary>
    </GlassPanel>
  );
}
