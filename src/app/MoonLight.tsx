import { useEffect, useRef } from 'react';
import { moonGlowStrength } from '../features/shared/moonGlow';
import { useMoonSky } from '../features/shared/moonSky';
import { useAppStore } from './store';

/** The light follows once the time has rested this long: it touches every surface of the page. */
const REST_MS = 200;

/**
 * Sets the moonlight variables the glass surfaces use (GlassPanel.module.css) on the root, so
 * every card, panel, pill and tooltip sees them. Its own component: a time step re-renders only
 * this, not the app shell. Rounded to what a 1.5 px edge can show (hundredths, whole degrees),
 * so most slider steps leave the page's styles alone, and only after the finger has stopped.
 * Switched off in the settings: no light.
 */
export function MoonLight() {
  const { position, illumination } = useMoonSky();
  const on = useAppStore((s) => s.moonlight);
  const strength = on
    ? Math.round(moonGlowStrength(position.altitudeDeg, illumination.illuminatedFraction) * 100) /
      100
    : 0;
  const mapBearing = useAppStore((s) => s.mapBearing);
  // On the screen: a map turned with the phone turns the light too. It only shows while there is some.
  const azimuthDeg = strength > 0 ? Math.round(position.azimuthDeg) - mapBearing : 0;

  const lit = useRef(false);
  useEffect(() => {
    const style = document.documentElement.style;
    const radians = (azimuthDeg * Math.PI) / 180;
    const values = {
      '--moon-light': String(strength),
      '--moon-az': `${String(azimuthDeg)}deg`,
      // From up on the screen the Moon lies toward (sin az, −cos az), y pointing down.
      '--moon-dx': Math.sin(radians).toFixed(3),
      '--moon-dy': (-Math.cos(radians)).toFixed(3),
    };
    const light = () => {
      for (const [name, value] of Object.entries(values)) style.setProperty(name, value);
      lit.current = true;
    };
    const timer = setTimeout(light, lit.current ? REST_MS : 0);
    return () => {
      clearTimeout(timer);
    };
  }, [strength, azimuthDeg]);

  return null;
}
