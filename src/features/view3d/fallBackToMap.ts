import { useAppStore } from '../../app/store';
import { VIEW3D_UNAVAILABLE } from './view3dText';

/** The 3D view can't be shown: say so and go back to the map. */
export function fallBackToMap(): void {
  const { addNotice, setView } = useAppStore.getState();
  addNotice(VIEW3D_UNAVAILABLE);
  setView('2d');
}
