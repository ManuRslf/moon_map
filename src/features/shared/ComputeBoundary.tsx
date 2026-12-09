import { Component, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import styles from './Panel.module.css';

const COMPUTE_FAILED = "Couldn't compute this for that place and time. Try another date or place.";

interface BoundaryProps {
  /** The computation's inputs: the boundary forgets a failure when they change. */
  inputs: string;
  fallback: ReactNode;
  children: ReactNode;
}

interface BoundaryState {
  failed: boolean;
  inputs: string;
}

/**
 * Resets on new inputs instead of remounting (a `key` would replace the whole subtree on every
 * time step, losing focus and any drag in progress).
 */
class InputsBoundary extends Component<BoundaryProps, BoundaryState> {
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
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Keeps a failed Moon computation to its own part of the page: shows `fallback` (by default a
 * short message) instead, and tries again whenever the place, time or refraction change.
 */
export function ComputeBoundary({
  fallback = <p className={styles.error}>{COMPUTE_FAILED}</p>,
  children,
}: {
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { latitude, longitude, elevationM } = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const refraction = useAppStore((s) => s.refraction);
  const inputs = `${latitude},${longitude},${elevationM},${instant.getTime()},${refraction}`;
  return (
    <InputsBoundary inputs={inputs} fallback={fallback}>
      {children}
    </InputsBoundary>
  );
}
