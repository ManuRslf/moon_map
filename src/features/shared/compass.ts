import { useAppStore } from '../../app/store';
import { startCompass, type CompassEnv, type CompassState } from './compassSensor';

/** iOS Safari's permission prompt for motion sensors (absent elsewhere). */
interface PermissionedOrientation {
  requestPermission?: () => Promise<string>;
}

function browserEnv(): CompassEnv {
  // Missing on pages that are not secure (plain http), whatever the DOM types say.
  const orientation = (globalThis as { DeviceOrientationEvent?: PermissionedOrientation })
    .DeviceOrientationEvent;
  return {
    target: window,
    requestPermission: orientation?.requestPermission?.bind(orientation),
    screenAngle: () => screen.orientation.angle,
    now: () => new Date(),
    place: () => useAppStore.getState().observer,
    setTimeout: (run, ms) => window.setTimeout(run, ms),
    clearTimeout: (id) => {
      window.clearTimeout(id as number);
    },
  };
}

let stop: (() => void) | null = null;
let pending: CompassState | null = null;
let frame = 0;

/** Readings arrive up to 60 times a second: the store gets at most one per frame. */
function report(state: CompassState) {
  if (state.status !== 'on') {
    cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    if (state.status === 'unavailable') stop = null;
    useAppStore.getState().setCompass(state);
    return;
  }
  pending = state;
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    if (pending && stop) useAppStore.getState().setCompass(pending);
    pending = null;
  });
}

/** Turns the compass off. */
export function stopCompass(): void {
  stop?.();
  stop = null;
  cancelAnimationFrame(frame);
  frame = 0;
  pending = null;
  useAppStore.getState().setCompass({ status: 'off' });
}

/** Turns the compass on or off. Must run from a tap: iOS asks for permission there. */
export function toggleCompass(): void {
  if (stop) {
    stopCompass();
    return;
  }
  stop = startCompass(browserEnv(), report);
}
