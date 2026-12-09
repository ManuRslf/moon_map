/** Short definitions shown as tooltips on technical terms (Term). One sentence each. */
export const TERMS = {
  altitude: 'Angle above the horizon. Negative means below it.',
  azimuth: 'Compass direction, clockwise from true north.',
  lit: 'Share of the Moon’s disk lit by the Sun, as seen from here.',
  phaseAngle: 'The Sun–Moon–Earth angle: 0° at full Moon, 180° at new Moon.',
  raDec:
    'Right ascension and declination: the Moon’s place on the sky’s own grid, like longitude and latitude.',
  rise: 'When the Moon’s top edge clears a flat, sea-level horizon (standard refraction).',
  set: 'When the Moon’s top edge drops below a flat, sea-level horizon (standard refraction).',
  transit: 'When the Moon crosses the meridian: its highest point that day.',
  distance: 'From you to the centre of the Moon.',
  apparentSize: 'How wide the Moon looks, in degrees and arcminutes (1′ = 1/60°).',
  elevation: 'Height above sea level.',
  refraction: 'The air lifts the Moon’s image, by about half a degree near the horizon.',
  timeZone: 'The place’s official local time, with its offset from UTC.',
  utc: 'Coordinated Universal Time, the world’s reference clock.',
  sky: 'Daylight until the Sun sets, twilight until it is 6° below the horizon, then night.',
} as const;
