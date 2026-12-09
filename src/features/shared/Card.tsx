import { Component, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import styles from './Card.module.css';
import { GlassPanel } from './GlassPanel';

const COMPUTE_FAILED = "Couldn't compute this for that place and time. Try another date or place.";

interface BoundaryProps {
  /** The computation's inputs: the boundary forgets a failure when they change. */
  inputs: string;
  children: ReactNode;
}

interface BoundaryState {
  failed: boolean;
  inputs: string;
}

/**
 * Resets on new inputs instead of remounting (a `key` would replace the whole card subtree on
 * every time step, losing focus and any drag in progress).
 */
class CardBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false, inputs: this.props.inputs };

  static getDerivedStateFromProps(
    props: BoundaryProps,
    state: BoundaryState,
  ): Partial<BoundaryState> | null {
    return props.inputs === state.inputs ? null : { failed: false, inputs: props.inputs };
  }

  static getDerivedStateFromError(): Partial<BoundaryState> {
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
  const { latitude, longitude, elevationM } = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const inputs = `${latitude},${longitude},${elevationM},${instant.getTime()},${refraction}`;
  return (
    <GlassPanel
      as="article"
      aria-labelledby={headingId}
      className={className ? `${styles.card} ${className}` : styles.card}
    >
      <h2 id={headingId} className={styles.heading}>
        {heading}
      </h2>
      <CardBoundary inputs={inputs}>{children}</CardBoundary>
    </GlassPanel>
  );
}
