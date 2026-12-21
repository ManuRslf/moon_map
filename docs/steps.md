# How Moon Map got here

The steps from an empty folder to today's app, oldest first. To try each one yourself, see the
[demo walkthroughs](demo.md).

## 1. The Moon's position, proven first (8 December 2026)

Everything else depends on this, so it came before any map: where the Moon is for an exact place,
height and time, its phase, and when it rises and sets in that place's own time zone. The results are
tested against NASA JPL Horizons and agree within 1 arcminute ([how it is checked](accuracy.md)). The
screen was a plain form with numbers. [Screenshots](screenshots/M1/)

## 2. The map (9 December)

The numbers moved onto a map: a line from you towards the Moon, and two more for where it rises and
sets that day. Click or drag to change where you stand. [Screenshots](screenshots/M2/)

## 3. A first look (9 December)

A glass interface over a photo of the Moon, for computers, tablets and phones.
[Screenshots](screenshots/redesign/)

## 4. Moving through time (9 December)

A slider and a chart of the Moon's height, over 6 hours, a day or a week. The map, the numbers and
the link in the address bar all follow. [Screenshots](screenshots/M3/)

## 5. Making it simple, in three rounds (9 to 11 December)

1. One sentence now answers "can I see the Moon?", and long texts became short tooltips.
   [Screenshots](screenshots/refinement/)
2. Fewer panels, icons instead of text, and settings behind one gear.
   [Screenshots](screenshots/refinement-2/)
3. The map fills the screen. The place and the time are two small buttons, and everything else waits
   until you open it. This is today's layout. [Screenshots](screenshots/refinement-3/)

## 6. Lining up with the Alps (17 December)

Which summits does the Moon pass close to, seen from where you stand? They glow on the map, but only
if no higher ground hides them: the app follows the line of sight over real terrain heights.
[Screenshots](screenshots/alps/)

## 7. Weather, with its uncertainty (19 December)

The answer now counts the clouds. It compares 51 runs of the European forecast model and says how many
of them agree, instead of pretending to be sure. Clouds are drawn on the map, and you can drag the Moon
to change the time. [Screenshots](screenshots/M4/)

## 8. Going public (20 December)

A README for visitors, the walkthroughs and the accuracy notes on their own pages, and a noncommercial
[license](../LICENSE).

Then the preparations for going online: a page on privacy, terms and credits (Settings › Privacy and
terms), the notices of every library used, and [strict rules](../public/_headers) for the browser: it
may only contact the services named on that page. The browser tests run under the same rules.

## 9. Online (20 December)

Moon Map is live at [moon-map-1hz.pages.dev](https://moon-map-1hz.pages.dev), hosted by Cloudflare Pages. Each change to the main branch
goes online by itself.

## 10. The map first on phones (20 December)

On a phone, upright or sideways, the site now opens on the map alone, with the place and the time.
The verdict and the Moon card wait behind a **More info** button at the bottom right. Held sideways,
the card opens on the left and the map stays in view beside it. [Screenshots](screenshots/phone/)

## 11. Place search through Open-Meteo (21 December)

Once the site was online, the place search failed: the free Photon server refuses searches that
come from sites on `pages.dev`, the address this site uses. The search now goes to Open-Meteo,
which already provides the weather. It finds towns, villages, mountains and postcodes (GeoNames
data), but not street addresses.

## 12. A 3D view and the phone's compass (21 December)

A **3D** button swaps the map for the view from where you stand: eyes 1.7 m above the ground, real
terrain and plain buildings from Cesium, and the Moon at its true size, phase and tilt, computed by
Moon Map itself. Hills and houses hide it as they would. Drag, pinch or use the arrow keys to look
around; the time controls move the Moon. **2D** goes back to the map.

On a phone, the map shows which way you point it, corrected for the local magnetic declination, and
lights up when you face the Moon. In 3D, the same button turns the phone into a window: hold it up
and the view follows it. The privacy page names Cesium, the new outside service, and the browser
rules allow it and nothing else.

## Next

Photo planning: when will the Moon stand behind a landmark?
