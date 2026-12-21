import { Component, lazy, Suspense, type ReactNode } from 'react';
import { useAppStore } from '../../app/store';
import type { Scene3dSources } from '../../providers/scene3d/scene3dSources';
import styles from '../shared/viewPanel.module.css';
import { VIEW3D_LOADING, VIEW3D_UNAVAILABLE } from './view3dText';

// The view and Cesium load only when 3D is opened: megabytes nobody on the map pays for.
const View3d = lazy(() => import('./View3d').then((m) => ({ default: m.View3d })));

/** If the 3D code can't load (offline, stale deploy), say so and go back to the map. */
class View3dBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch() {
    const { addNotice, setView } = useAppStore.getState();
    addNotice(VIEW3D_UNAVAILABLE);
    setView('2d');
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The street-level 3D view, in the map's place. */
export function View3dPanel({ sources }: { sources: Scene3dSources }) {
  return (
    <section className={styles.panel} aria-label="3D view from the place">
      <div className={styles.frame}>
        <View3dBoundary>
          <Suspense fallback={<p className={styles.message}>{VIEW3D_LOADING}</p>}>
            <View3d sources={sources} />
          </Suspense>
        </View3dBoundary>
      </div>
    </section>
  );
}
