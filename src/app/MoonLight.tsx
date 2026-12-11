import { useEffect } from 'react';
import { moonGlowStrength } from '../features/shared/moonGlow';
import { useMoonSky } from '../features/shared/moonSky';
import { useAppStore } from './store';

/**
 * Sets the moonlight variables the glass surfaces use (GlassPanel.module.css) on the root, so
 * every card, panel, pill and tooltip sees them. Its own component: a time step re-renders only
 * this, not the app shell. Rounded to what a 1.5 px edge can show (hundredths, whole degrees),
 * so most slider steps leave the page's styles alone. Switched off in the settings: no light.
 */
export function MoonLight() {
  const { position, illumination } = useMoonSky();
  const on = useAppStore((s) => s.moonlight);
  const strength = on
    ? Math.round(moonGlowStrength(position.altitudeDeg, illumination.illuminatedFraction) * 100) /
      100
    : 0;
  // The direction only shows while there is light.
  const azimuthDeg = strength > 0 ? Math.round(position.azimuthDeg) : 0;

  useEffect(() => {
    const style = document.documentElement.style;
    const radians = (azimuthDeg * Math.PI) / 180;
    const values = {
      '--moon-light': String(strength),
      '--moon-az': `${String(azimuthDeg)}deg`,
      // On a north-up screen the Moon lies toward (sin az, −cos az), y pointing down.
      '--moon-dx': Math.sin(radians).toFixed(3),
      '--moon-dy': (-Math.cos(radians)).toFixed(3),
    };
    for (const [name, value] of Object.entries(values)) style.setProperty(name, value);
    return () => {
      for (const name of Object.keys(values)) style.removeProperty(name);
    };
  }, [strength, azimuthDeg]);

  return null;
}
