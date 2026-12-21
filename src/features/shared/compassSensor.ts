import { normalizeAngle } from '../../core/geo/angles';
import { magneticDeclinationDeg } from '../../core/geo/declination';
import {
  alphaFromCompassHeading,
  pointingHeadingDeg,
  type DeviceAngles,
} from '../../core/geo/orientation';
import type { GeoPoint } from '../../core/types';

/** One reading of the phone's orientation, referred to true north. */
export interface CompassReading {
  /** W3C angles with alpha turned to true north (the declination applied). */
  angles: DeviceAngles;
  /** Where the phone points (back when held up, top edge when flat), true north. */
  headingDeg: number;
  /** Half the beam's width: the phone's stated accuracy, never under 10°. */
  halfWidthDeg: number;
  /** The screen's orientation angle (0 portrait, 90 / 270 sideways). */
  screenAngleDeg: number;
}

export type CompassState =
  | { status: 'off' }
  | { status: 'waiting' }
  | { status: 'on'; reading: CompassReading }
  | { status: 'unavailable'; message: string };

/** What the sensor needs from the browser, injected so the logic can be tested without one. */
export interface CompassEnv {
  target: EventTarget;
  /** iOS Safari: `DeviceOrientationEvent.requestPermission`, which must run from a tap. */
  requestPermission?: (() => Promise<string>) | undefined;
  screenAngle: () => number;
  now: () => Date;
  /** The chosen place, for the magnetic declination. */
  place: () => GeoPoint;
  setTimeout: (run: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
}

export const COMPASS_TIMEOUT_MS = 2000;
export const MIN_HALF_WIDTH_DEG = 10;
export const NO_COMPASS = 'This device has no compass';
export const MOTION_DENIED =
  "Motion and orientation access is off. Allow it in the browser's site settings.";

/** The fields we read from a `DeviceOrientationEvent` (WebKit adds the compass ones). */
interface OrientationFields {
  alpha?: number | null;
  beta?: number | null;
  gamma?: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

const ABSOLUTE = 'deviceorientationabsolute';
const ANY = 'deviceorientation';

/**
 * Listens to the phone's orientation and reports compass states: waiting, then readings (true
 * north), or why there are none. Readings come from absolute orientation events (Chrome:
 * `deviceorientationabsolute`; Firefox: `absolute: true`) or Safari's compass heading. Returns a
 * function that stops listening.
 */
export function startCompass(env: CompassEnv, onState: (state: CompassState) => void): () => void {
  let stopped = false;
  let listening = false;
  let gotAbsolute = false;
  let timer: unknown = null;
  let declination = { key: '', deg: 0 };

  function declinationAt(): number {
    const place = env.place();
    const now = env.now();
    // Changes by hundredths of a degree a day and across kilometres: computed once per day and 0.1°.
    const key = `${place.latitude.toFixed(1)},${place.longitude.toFixed(1)},${now.toISOString().slice(0, 10)}`;
    if (key !== declination.key) declination = { key, deg: magneticDeclinationDeg(place, now) };
    return declination.deg;
  }

  function accept(fields: OrientationFields, alphaDeg: number, accuracyDeg: number | undefined) {
    const { beta, gamma } = fields;
    if (typeof beta !== 'number' || typeof gamma !== 'number') return;
    if (timer !== null) {
      env.clearTimeout(timer);
      timer = null;
    }
    // A heading clockwise + declination is true; alpha runs counter-clockwise, so subtract.
    const angles = {
      alphaDeg: normalizeAngle(alphaDeg - declinationAt()),
      betaDeg: beta,
      gammaDeg: gamma,
    };
    const halfWidthDeg =
      accuracyDeg !== undefined && accuracyDeg > MIN_HALF_WIDTH_DEG
        ? accuracyDeg
        : MIN_HALF_WIDTH_DEG;
    onState({
      status: 'on',
      reading: {
        angles,
        headingDeg: pointingHeadingDeg(angles),
        halfWidthDeg,
        screenAngleDeg: env.screenAngle(),
      },
    });
  }

  function onAbsolute(event: Event) {
    const fields = event as OrientationFields;
    if (typeof fields.alpha !== 'number') return;
    gotAbsolute = true;
    accept(fields, fields.alpha, undefined);
  }

  function onAny(event: Event) {
    if (gotAbsolute) return;
    const fields = event as OrientationFields;
    if (typeof fields.webkitCompassHeading === 'number' && fields.webkitCompassHeading >= 0) {
      accept(
        fields,
        alphaFromCompassHeading(fields.webkitCompassHeading),
        fields.webkitCompassAccuracy,
      );
    } else if (fields.absolute === true && typeof fields.alpha === 'number') {
      accept(fields, fields.alpha, undefined);
    }
  }

  function unlisten() {
    if (!listening) return;
    listening = false;
    env.target.removeEventListener(ABSOLUTE, onAbsolute);
    env.target.removeEventListener(ANY, onAny);
  }

  function listen() {
    listening = true;
    env.target.addEventListener(ABSOLUTE, onAbsolute);
    env.target.addEventListener(ANY, onAny);
    timer = env.setTimeout(() => {
      timer = null;
      unlisten();
      onState({ status: 'unavailable', message: NO_COMPASS });
    }, COMPASS_TIMEOUT_MS);
  }

  onState({ status: 'waiting' });
  if (env.requestPermission) {
    env.requestPermission().then(
      (answer) => {
        if (stopped) return;
        if (answer === 'granted') listen();
        else onState({ status: 'unavailable', message: MOTION_DENIED });
      },
      () => {
        if (!stopped) onState({ status: 'unavailable', message: MOTION_DENIED });
      },
    );
  } else {
    listen();
  }

  return () => {
    stopped = true;
    unlisten();
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
  };
}
