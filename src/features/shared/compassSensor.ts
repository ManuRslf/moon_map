import { normalizeAngle } from '../../core/geo/angles';
import { magneticDeclinationDeg } from '../../core/geo/declination';
import { alphaFromCompassHeading, pointingHeadingDeg } from '../../core/geo/orientation';
import type { GeoPoint } from '../../core/types';

/** One reading of the phone's orientation, referred to true north. */
export interface CompassReading {
  /** Where the phone points (back when held up, top edge when flat), true north. */
  headingDeg: number;
  /** Half the beam's width: the phone's stated accuracy, never under 10°. */
  halfWidthDeg: number;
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
  now: () => Date;
  /** The chosen place, for the magnetic declination. */
  place: () => GeoPoint;
  /** How far the page has turned on the screen: 90 with the phone turned left, a quarter. */
  screenAngleDeg: () => number;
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

/**
 * Safari's compass heading is that of the phone's top edge. Tilted further than this, that edge points
 * at the sky, then back over the shoulder.
 */
const TOP_EDGE_MAX_TILT_DEG = 80;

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
  /** From Safari's own alpha, which starts anywhere but turns with the phone, to its compass. */
  let alphaToNorth: number | null = null;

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
    const headingDeg = pointingHeadingDeg(
      {
        alphaDeg: normalizeAngle(alphaDeg - declinationAt()),
        betaDeg: beta,
        gammaDeg: gamma,
      },
      env.screenAngleDeg(),
    );
    const halfWidthDeg =
      accuracyDeg !== undefined && accuracyDeg > MIN_HALF_WIDTH_DEG
        ? accuracyDeg
        : MIN_HALF_WIDTH_DEG;
    onState({ status: 'on', reading: { headingDeg, halfWidthDeg } });
  }

  function onAbsolute(event: Event) {
    const fields = event as OrientationFields;
    if (typeof fields.alpha !== 'number') return;
    gotAbsolute = true;
    accept(fields, fields.alpha, undefined);
  }

  /** The alpha for Safari's compass heading: held on to while the phone is raised past upright. */
  function safariAlpha({ alpha, beta }: OrientationFields, compassHeadingDeg: number): number {
    const byCompass = alphaFromCompassHeading(compassHeadingDeg);
    if (typeof alpha !== 'number' || typeof beta !== 'number') return byCompass;
    if (Math.abs(beta) < TOP_EDGE_MAX_TILT_DEG) alphaToNorth = byCompass - alpha;
    return alphaToNorth === null ? byCompass : alpha + alphaToNorth;
  }

  function onAny(event: Event) {
    if (gotAbsolute) return;
    const fields = event as OrientationFields;
    if (typeof fields.webkitCompassHeading === 'number' && fields.webkitCompassHeading >= 0) {
      accept(
        fields,
        safariAlpha(fields, fields.webkitCompassHeading),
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
