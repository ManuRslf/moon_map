# Demo walkthroughs

What each milestone added, step by step, with its screenshots and design notes. Later milestones
changed the look of earlier ones, so older screenshots show older versions. Links that start with
`/?lat=…` go after the app's address (`http://localhost:5173` while developing).

## Demo (M1)

1. Open the app. A first visit starts at Greenwich, at the current time, and invites you to pick a
   place; later visits start at the last place you chose.
2. **Find a place**: type "Paris" and press _Search_. Searches run only on submit: one request per
   search. Pick a result. The elevation is then
   looked up automatically.
3. **Date and local time**: the time is wall-clock time _at the chosen place_, in its IANA time
   zone, whatever your computer's zone is. The UTC instant is shown under the inputs. Try
   2026-03-29 02:30 in Paris. That time does not exist (the DST gap), so the app moves it forward
   and says so.
4. **Refraction**: the checkbox switches between the airless geometric position and the
   apparent position with standard atmospheric refraction. Near the horizon this changes the
   altitude by about half a degree.
5. **Rise, transit and set**: events for the local calendar day. At high latitudes you may see
   "The Moon stays above the horizon all day" or "below the horizon all day". Example:
   [Tromsø, 20 Jan 2027](http://localhost:5173/?place=Troms%C3%B8%2C+Norway&lat=69.65163&lon=18.95586&elev=16&t=2027-01-20T12:00:00Z&refr=1).
6. **Share**: the URL always holds the full state: `lat`, `lon`, `elev` (m), `t` (ISO UTC),
   `refr` (0/1) and `place`. Invalid parameters fall back to defaults and a notice says which ones.

## Demo (M2: 2D map)

1. Open
   [Paris, 23 Dec 2026, 21:00](http://localhost:5173/?lat=48.8566&lon=2.3522&elev=35&t=2026-12-23T20:00:00Z&place=Paris).
   The map fills the top of the page:
   - The observer is the ring in the middle.
   - The **solid** line is the direction of the Moon now. It turns **dashed** when the Moon is
     below the horizon (try 12:00 the same day).
   - The Moon sits on that line, lit as it is at that moment. Below the horizon it is a dotted
     outline instead: there is nothing to see yet.
   - The thin, labelled lines show where the Moon rises (blue) and sets (pink) that local day.
2. **Move the observer**: click the map, or drag the ring. The heading switches to coordinates,
   the elevation is looked up again and the URL updates. The map stays where you put it. A place
   from search, the coordinates form or a link recentres it, even when it is the same place
   again. Zoom with the wheel, a pinch, a double-click or `+`/`−`.
3. **Lines** are geodesics on the WGS-84 ellipsoid (GeographicLib) that start along the
   topocentric azimuth. They always reach past the edge of the view (at most 5000 km). They stay
   continuous across the 180° meridian (try Suva, Fiji, zoomed out) and stop at the Mercator
   edge near the poles.
4. **Legend** (top left of the map): it repeats every direction as text, e.g. "Moonrise 15:56,
   45.5° NE", so the map's content is also available without the map.
5. **Failures**: without WebGL 2, or if the map style can't load, a short message replaces the
   map and everything else keeps working. A tile that fails shows a small notice.

The map (MapLibre GL, about 310 kB gzipped plus its worker) loads on demand. The initial bundle
is 177 kB gzipped (M1: 175 kB).

## Demo (glass interface)

The whole app sits on a NASA render of the Moon, cropped so its lit edge rises behind the cards.
Screenshots at 1440×900, 1024×768 and 390×844, settings open and collapsed:
[docs/screenshots/redesign/](screenshots/redesign/).

1. **Desktop (≥ 1024 px)**: the map takes the top 60 % of the screen. Settings float over its left
   side in a glass panel: place search, coordinates, date and local time, view, layers,
   refraction, units. The panel button on its top right collapses it to an icon rail; the rail's
   buttons reopen it at search or at the date. The map keeps the observer centred in the part the
   panel leaves free. The cards below show position (with a sky dial: zenith in the middle,
   horizon as the rim), phase, rise/transit/set, distance and apparent size, weather and timeline.
2. **Tablet (768–1023 px)**: the same panel starts collapsed; cards in two columns.
3. **Phone (< 768 px)**: a bar at the bottom keeps the place and time in view; **Settings** opens
   them in a bottom sheet (Esc, ✕ or a tap outside closes it). Cards in one column.
4. **Map controls** (top right): zoom, **use my location** (asks for permission only when
   pressed; the position is only used to set the place) and a north mark (north is up,
   unless the compass is on).
5. **Units**: "km, m" or "mi, ft". Remembered on this device, not put in the link.
6. **Not built yet**, shown honestly: the 3D view and the buildings layer (disabled, with the
   reason).
7. **Readability**: text contrast was measured on real screenshots against the brightest
   backdrop pixel behind each text: all ≥ 4.5:1 (lowest 5.6:1). Without `backdrop-filter`, or with
   `prefers-reduced-transparency`, panels are solid. Reduced motion: no slide or fade.

Panning speed with the glass panel open could not be measured meaningfully in headless Chromium
(software WebGL: about 15–20 fps with or without the panel). Check it on a real laptop: DevTools
→ Rendering → Frame rendering stats, then drag the map with the panel open.

Initial bundle: 181 kB JS gzipped, 5 kB CSS. Inter (variable, latin): 73 kB; only the subsets a
page needs are downloaded. Background: 25 kB (AVIF, 1920 px) to 48 kB (WebP, 2560 px).

## Demo (M3: time slider and sky path)

Screenshots: [docs/screenshots/M3/](screenshots/M3/).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1` and scroll to
   **Timeline** (full width on wide screens).
2. **The chart**: the Moon's altitude over the local day. It is solid above the horizon and
   dashed below, as on the map. The dot and the blue line are the current moment, at the exact
   altitude shown in the position card. Hover to read any time; click to go there.
3. **The slider** moves the app's moment. Every card, the sky dial and the map follow, and the
   link updates when you stop. With the keyboard: arrows step one minute, Page Up/Down make
   bigger jumps, Home/End go to the window's first and last minute.
4. **6 hours / Day / Week**:
   - 6 hours: local blocks 00–06, 06–12, 12–18 and 18–24;
   - Day: midnight to midnight;
   - Week: Monday to Sunday.

   **Previous / Next** keep the local time of day (21:30 stays 21:30 across a clock change).
   **Now** returns to the present.

5. **Clock changes**: open `t=2026-03-29T12:00:00Z`. The day is 23 hours long: the slider ends at
   23:59, and the axis skips 02:00.
6. **Sky path**: the position card's dial now draws the Moon's path across the sky for the day.
   It is clipped at the horizon; the compass letters sit just outside the rim.
7. **Show as a table**: the same altitudes and azimuths, every hour (every 6 hours for a week).
8. Cloud cover joined the chart in M4 (see below).

Cost of one slider step: about 1.4 ms of React work (median, production build). The map's
repaint is on top of that; headless Chromium renders it in software, so judge the feel on a real
laptop.

## Demo (UI refinement)

Screenshots at 1440×900, 1024×768 and 390×844:
[docs/screenshots/refinement/](screenshots/refinement/).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1`.
2. **Viewing verdict** (top panel): "Great time to see the Moon", with the chance of a clear sky under it.
   It uses the Moon's altitude and phase and whether the Sun is up (and, since M4, the clouds). Set the
   time to 12:00: "The Moon is not up". **Next good time** jumps to the first one in the
   next 30 days.
3. **Panels**: Viewing verdict, Moon, Location and Time. Each header opens and closes its panel
   and shows a one-line summary while closed. The **Panels** switches in the settings do the same.
   Verdict and Moon start open; the choice is remembered on this device.
4. **Settings**: place search (the icon button searches), **Manual location** (coordinates and
   elevation, closed by default), date and time, the timeline, panel switches, **Display** (view,
   layers, refraction, units) and **About** (every data source and its licence).
5. **Timeline** in the settings: on screens 768 px and wider, the ↔ button moves it below the map
   at full width, and back again. The span, the table and the time stay as they were. Moonrise
   and moonset are dots on the horizon line, in the same colours as on the map and in the Moon
   panel.
6. **Tooltips**: hover a dotted-underlined term (Altitude, Azimuth, lit, Moonrise…) for about
   0.6 s, or focus it with Tab, or tap it. Icon buttons have tooltips too. Esc closes them.
7. **Moonlight**: the glass panels get a faint light edge on the side the Moon is on (east at
   21:00 here). Its strength follows the Moon's altitude and phase; there is none when the Moon is
   down or less than 20 % lit.
8. **Readability**: text contrast measured on real screenshots against the brightest backdrop
   pixel behind each text, with every drawer, panel and the expanded timeline open: all ≥ 4.5:1
   (lowest 5.9:1).

Initial bundle: 190 kB JS gzipped (181 kB at the glass redesign), 6.8 kB CSS.

## Demo (UI refinement, round 2)

Screenshots (desktop, iPad landscape and portrait, phone):
[docs/screenshots/refinement-2/](screenshots/refinement-2/).

1. Open
   `/?lat=48.8566&lon=2.3522&elev=35&place=Paris&t=2026-12-23T20:00:00Z&refr=1`.
2. **Below the map**, only two things: the verdict line ("Great time to see the Moon", the clouds
   caveat behind its ⓘ) and the **Moon over Paris** panel. Its
   **More details** holds RA/Dec, phase angle, the coordinates and elevation, local time, time
   zone, UTC and whether it is day or night.
3. **Moonlight on the map**: a soft glow from the edge the Moon is on (east here), as strong as
   the glass edges. Set the time to 12:00 (Moon down): no glow.
4. **Place and time** (the left panel; on phones, the pencil in the bottom bar): search, manual
   location, date and time (the clock icon beside the heading is "Now"), and the timeline.
5. **Settings** (the gear, top right of the map): show or hide the verdict, open the Moon panel,
   the wide timeline (tablets and up), the moonlight effect, view, layers, refraction, units, and
   About. Esc or a click outside closes it. The verdict and moonlight choices are remembered on
   this device.
6. **Buttons** are icons ([Phosphor](https://phosphoricons.com), duotone) without a box; hover
   or focus one for its name. The touch area stays 44 px.
7. **Readability**: contrast measured on real screenshots with every drawer, the Settings menu
   (top and end) and the expanded timeline open: all text ≥ 4.5:1 (lowest 5.95:1).

On an iPad on the same Wi-Fi: `pnpm build && pnpm preview --host 0.0.0.0 --port 4175`, then open
`http://<this computer's LAN IP>:4175`. "Use my location" needs HTTPS, so on the iPad search for
the place instead. If the page doesn't load, the firewall may be blocking the port.

Initial bundle: 202 kB JS gzipped, 7.0 kB CSS. About 10 kB of the 12 kB increase is icon data:
each Phosphor icon file carries all six weights, and only duotone is used (to trim in M7).

## Demo (UI refinement, round 3: map first)

Screenshots (desktop, iPad landscape and portrait, phone; each panel open):
[docs/screenshots/refinement-3/](screenshots/refinement-3/).

1. Open
   `/?lat=46.2044&lon=6.1432&elev=375&place=Geneva&t=2026-12-24T20:00:00Z&refr=1`.
2. **The map fills the screen.** On top: two pills, **📍 Geneva** and **🕘 Thu 24 Dec, 21:00**,
   and the verdict as a headline ("Great time to see the Moon").
   Top right: the gear and the map controls.
3. **The Moon card** (top left; at the bottom on phones): phase, altitude and direction, % lit,
   and the map key with the day's moonset and moonrise. **Show more** grows it into the full
   details (position and sky dial, phase, distance and size, rise/transit/set, More details).
   Every visit starts with the short card.
4. **The place pill** opens search and Manual location; **the time pill** opens date, time, Now
   and the timeline. One panel at a time; Esc, ✕, the pill again or a tap on the map closes it
   (the tap never moves the observer). Typed text stays when a panel closes.
5. **Phones**: the place panel drops from the top, the time panel rises from the bottom (at most
   half the screen), so the map stays in view while you scrub; the verdict heads the card. The
   time pill drops the weekday when the bar is narrow.
6. **The observer stays in the free part of the map**: the camera pads by whatever covers it
   (pills, card, an open panel). The verdict headline doesn't count, so the map doesn't jump when
   the verdict gains its next good time while you scrub.
7. **Settings** (the gear): verdict on/off, moonlight, view, layers, refraction, units, About.
   Opening it closes a pill's panel.
8. **Readability**: contrast measured on the screenshots (every text box against the rendered
   pixels around it, 14 states): all ≥ 4.5:1, lowest 8.3:1.

On an iPad on the same Wi-Fi: `pnpm dev` now listens on the network (`vite.config.ts`,
`host: true`). Open `http://<this computer's LAN IP>:5173`. This exposes the dev server to
everyone on that network, so use it on a network you trust.

Initial bundle: 198 kB JS gzipped (was 202 kB), 6.3 kB CSS (was 7.0 kB): the Moon photo
background and the old panels are gone.

## Demo (Alps alignments)

Screenshots (desktop and phone: Geneva by Mont Blanc, the arrow from Lyon, the framed view,
Settings): [docs/screenshots/alps/](screenshots/alps/).

1. Open `/?lat=46.2096&lon=6.1503&elev=375&place=Geneva&t=2026-03-15T04:50:00Z`.
2. **The key reads "Moon by Mont Blanc / Monte Bianco now"**: the Moon passes 0.08° from its
   summit at that minute, and the summit is in plain sight from Geneva.
3. **The heat map** (gold, over the Alps) shows every summit the Moon passes around today,
   seen from your place, brighter the closer it passes. Each spot carries its summit's name;
   where names would overlap, the closer pass keeps its name, and zooming in shows more. The
   summit the Moon is by right now glows and carries a highlighted name. Summits that terrain hides are left out; ones that the terrain
   data can't settle within its error are dimmer and say "may be hidden". A pass doesn't count
   when the Moon is lower than the summit by more than half its width: it is behind the mountain.
   A rising or setting Moon that passes just below a summit still counts from the moment it is
   level beside it.
4. **Zoomed in, a small arrow** at the map's edge points to that summit (or to the best one still to
   come today), with its name and the time they line up: "Mont Blanc 05:50 ↘". Hover it for the height. A tap
   moves time to that minute and frames you and the summit.
5. **Settings › Map**: "Alps alignments" on or off (remembered), and **How close**: Close 1°
   (Moon touching the summit), Around 3° (the default), Nearby 6° (Moon in the same view). The
   heat fades out at twice the chosen distance.
6. **Out of range** (Paris, Greenwich): nothing is computed and no terrain is fetched.

How it works: 46,411 named Alpine summits from OpenStreetMap ship with the app (loaded only
when the feature runs). A worker finds the summits the Moon passes within twice the chosen
distance today, seen from the ground under you (the terrain data's, if your place's elevation is
lower). It then walks each sight line over AWS Terrain Tiles (finer tiles near you, coarser far
away, with Earth curvature and refraction). The walk stops at the first ridge that surely hides
the summit. Tiles are cached on the device for a year.

First visit, production build, real tiles (three runs): Zermatt 2.5–3.0 s, Saas-Fee 2.5–4.0 s,
Geneva 3.3–6.1 s, Lyon 5.1–6.0 s, 7–22 tiles (1.0–2.8 MB). Revisits: 0.3–1.5 s, nothing
fetched. Places far from the Alps wait longest: the tiles come from one US server, and each
batch of tiles takes 0.4–1.7 s.

## Demo (M4: weather and clouds)

Screenshots (1440, 1280 and 390 px): [docs/screenshots/M4/](screenshots/M4/). Forecasts reach about 15 days ahead, so pick a
date in the next two weeks.

1. Open the app, choose a place and a time when the Moon is up. **The verdict** now counts the
   clouds and carries a small picture (see the demo of the pictures below). Its ring is:
   - **green**: the Moon is well placed and at least 60% of the forecast runs have a clear sky
     (less than 30% cloud);
   - **amber**: not sure. Between 30% and 60% of the runs are clear, the Moon is up in
     daylight, or the clouds aren't known;
   - **red**: the Moon is badly placed, or fewer than 30% of the runs are clear.

   **Next good time** follows the same rules; tap it to go there. Beyond the forecast it
   says "Clouds not known yet".

2. **Clouds on the map**: as much cloud as forecast, for the hour shown, drawn under the place
   names. Their amount is the forecast; their shapes and shading are invented (the forecast has one value about
   every 25 km). Move the slider: the clouds follow hour by hour. Zoom out to see the weather
   around you. Settings › Map › **Clouds** turns them off (remembered on this device).
3. **The key** reads "Clouds 25% (0–70%)": the middle forecast run, then the range that eight runs
   in ten fall in. **Show more** adds the chance of a clear sky, low/mid/high cloud, rain, visibility,
   the model and when its runs started.
4. **The timeline** shows the same range as a grey band behind the Moon's curve, and the table has
   a Clouds column.
5. **Move the Moon**: press the hand on the right of the map, then drag the Moon round the
   place. Time follows it, day after day if you keep turning. In the tropics there are directions the
   Moon never takes: there it stays where it is. With the keyboard: arrows step 10
   minutes, Page Up/Down an hour.
6. **No forecast**: pick a date next month, or one in the past. The map has no clouds and the card
   says so; nothing is extrapolated.

Quota: the free Open-Meteo service allows 600 calls a minute. A view of the map costs at most 80,
once for all its hours, and answers are kept for 3 hours. If the quota runs out, the app waits for
it to reset and keeps the clouds it has.

Drawing the clouds runs in a worker: about 0.2 s for a new view, under 20 ms for another hour.
Initial bundle: 208 kB JS gzipped, 6.8 kB CSS.

## Demo (privacy and terms)

1. Open Settings and follow **Privacy and terms** at the bottom. The page works without JavaScript and
   says which outside service receives what, what stays in your browser, the terms, who publishes and
   hosts the site, and the credits.
2. At its end, **open-source libraries and their licenses** opens the notices of every library in the
   app. The list is made again by each build.

## Demo (phones: the map first)

Screenshots, upright and sideways: [docs/screenshots/phone/](screenshots/phone/).

1. Open the site on a phone, or in a browser window narrower than 768 px or lower than 500 px. Only
   the map, the place, the time, the gear and the map buttons show.
2. Tap **More info** at the bottom right: the Moon card opens with the verdict on top. Upright it
   rises from the bottom; sideways it opens on the left, with the map beside it.
3. The cross beside **Share** hides it again. Every visit starts with it hidden.

## Demo (M5: the phone's compass)

Screenshots: [docs/screenshots/compass/](screenshots/compass/).

1. Run `pnpm dev:phone` and open the `https://` address it prints on the phone (see the README).
2. Tap the compass button on the map. The browser may ask for access to the motion sensors.
3. Turn around. The map turns with you: what is ahead of you is up on the screen, and the N shows
   where north went. A beam shows the way the phone points, at least ±10° wide, corrected for
   magnetic declination (World Magnetic Model 2025).
4. Turn until the Moon is straight up on the map. The beam takes the Moon's colour, the text says
   "Facing the Moon", and the Moon is in front of you. Raise the phone towards it: the map holds its
   direction.
5. Drag or zoom the map: it waits for your finger, then turns with you again.
6. Tap the button again to turn it off, and north comes back up. A device without a compass says so; computers without a
   touch screen don't show the button.

## Demo (easier every day)

Screenshots (desktop, phone upright and sideways): [docs/screenshots/everyday/](screenshots/everyday/).

1. **Your place is remembered.** The first visit shows "Pick a place" at the top left. Pick one,
   close the page and open it again: it starts there. A place that came with someone's link is never
   kept instead of yours.
2. **Undo a stray tap.** Tap the map: the place moves, with a small **Undo** right beside it for 8
   seconds (longer while the pointer is on it).
3. **What comes next.** The map and its key show the next moonset and moonrise, with the weekday when
   it is another day ("Moonset Fri 09:32"). The summit arrow no longer points at a summit the Moon has
   already passed today. The whole day is still in **Show more** and on the timeline.
4. **Words first.** The card says "In the east" and "Halfway up". The numbers are in **Show more**.
5. **The answer on a phone.** **More info** carries the verdict's picture, so you know before you open it.
6. **Share.** On a phone it opens the phone's own share sheet; on a computer it copies the link.
7. **The time slider** is the first thing in the time panel, in view without scrolling, on small
   phones and sideways too. **Now** sits between the arrows.
8. **Credits.** OpenFreeMap, OpenMapTiles, OpenStreetMap and Open-Meteo stay named on the map, in
   small text. The "i" beside them opens the rest, and moving the map closes it.

## Demo (smooth in the hand)

Screenshots (phone upright and sideways, computer): [docs/screenshots/smooth/](screenshots/smooth/).
Best tried on a phone, or in a browser that imitates one.

1. **The Moon comes first.** Open the site: the Moon and its lines appear as soon as the map can hold
   them. The mountains are worked out afterwards.
2. **Slide the time.** Open the time and move the slider. The Moon follows the finger; the cards and
   the glow catch up when it rests. On an Android phone, passing moonrise or moonset gives a tiny buzz.
3. **Jump in time.** Press **Now**, an arrow or the next good time: the Moon glides there in under half
   a second, and the clouds of one hour melt into the next. With reduced motion switched on, it jumps.
4. **Swipe a card away.** **More info**, the place and the time slide in. Swipe them back the way they came,
   or press the cross.
5. **Back.** With a card open, Back closes it. With nothing open, it leaves the site as usual.
6. **Double tap** to zoom in. A single tap still moves your place, a quarter of a second later: the
   time it takes to know that no second tap is coming.
7. **Keep the Moon in view.** Open a card: the place and the Moon stay in the part that is still free, and
   labels make room for each other. On very small screens a label or the summit arrow may step aside.
8. **The compass** keeps the screen on while it is in use.

Measured on a simulated phone, before and after. Real phones will differ.

|                                                     | Before    | After     |
| --------------------------------------------------- | --------- | --------- |
| Moon on the map, slow 4G                            | 12–13 s   | 5.5 s     |
| Moon on the map, fast 4G                            | 2.6–2.7 s | 1.5–2.0 s |
| Time slider, processor slowed 7 times (cheap phone) | 25–43 fps | 51–54 fps |
| Time slider, processor slowed 4 times               | 52–58 fps | 60 fps    |

## Demo (a picture for the verdict)

Screenshots (computer, phone, and every picture): [docs/screenshots/pictures/](screenshots/pictures/).

1. **One look.** The verdict, and **More info** on a phone, carry a small picture of what you would see.
   Its ring is green, amber or red, as the arrow was.
2. **Move through the day.** The sky in the picture is dark at night, pink at dusk and dawn, blue by day.
   The Moon in it is lit as it is at that moment, and mirrored south of the equator.
3. **The Moon itself.** Pick a time before moonrise: it is under the ground. Just after, it is behind a
   mountain (under 5° up), then near the horizon (under 15°). Around a new Moon it is a hair-thin crescent.
4. **The weather.** Move through the next two weeks: some clouds, a covered sky, rain, snow or a storm.
   Past the forecast, a cloud with a question mark.
5. **Fog and thin clouds** have their own words now: "Fog may hide the Moon" or "Probably too foggy"
   when one sees less than 1 km, and "Thin clouds may dim the Moon" when the only clouds are high up.
   The next good time is never in fog.

## Demo (the time on the map)

Screenshots (phone, sideways, computer): [docs/screenshots/tapes/](screenshots/tapes/).

1. **The map alone.** Open the site: the map, the date and the time at the bottom, and the place right above
   them (at the top left on a phone). Nothing else, on a computer too.
2. **Pull the hours** under the mark, in steps of five minutes. Behind them are the Sun's path, warm until it
   sets, and the Moon's, solid while it is up and dotted while it is down. The orange dot is the sunset, and
   near it the hours rest on it. **Pull the days** below: whole days, at the same local time, with the Moon
   of each evening. A flick runs on.
3. **Tap** a day or an hour to go there, or the words in the middle for the calendar and the clock. With the
   keyboard, arrows step a day or five minutes, Page Up and Down a week or an hour.
4. **Sunset** holds the time at the sunset while you pull the days: in Paris 17:00 on 28 December, 21:58 on
   21 June. Pull the hours to stay up to an hour and a half before or after it; further, or a second press,
   lets go. In Tromsø in December it says "No sunset".
5. **A soft tick** at every hour, quarter and day you slide past, and a light vibration on an Android phone
   (iPhones don't let websites vibrate). Settings, **Sliding the time**, turns off either one.
6. **Now** appears two minutes away from the present, and takes you back.
7. **Clock changes.** In Paris, pick 29 March 2026 and 02:30: "The clocks skip 02:30 that day". On
   25 October it comes twice.
8. **Press the place.** Its card spreads out of the name, without an edge. Search, take **Where I am**, one of the last places
   you chose, or type **Coordinates**. The map flies there while a small Moon turns in the button: three
   seconds at most, to the other side of the world too (it was nine).
9. **More info** grows out of its button the same way, with the verdict, the graph with the clouds, and
   the time slider. **Show more** has all the numbers. Beside it a wide map stays exactly where it is. As the
   time slides, the words fade into the next ones and the card never jumps.
10. **The blur.** Behind an open card the map is a little blurred. Hold the time slider, or pull the graph:
    it turns sharp until you let go. A tap beside the card closes it and never moves your place.
11. **Loading.** On a slow connection, a Moon in pixels goes from dark to full and back, then flies to its
    place on the map. With reduced motion switched on it stands still.

Measured on a simulated phone, processor slowed 4 times (7 times): cards and blur 54–60 (42–60) frames a
second, the time slider with the map turning sharp 60 (50), the tapes 56–60 (50–59).
