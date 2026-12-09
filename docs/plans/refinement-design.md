# UI refinement pass: design

Brief: `instructions.md` ("UI refinement pass (after human review)", 2026-12-09).
Status: **not yet reviewed.** The user said "please do it everything task NOW" and did not answer
the four questions raised before the reset, so every choice below that the brief leaves open is
Claude's own and marked _(my call)_. Work is on the branch `ui-refinement`; nothing is merged
until the user has looked at it.

## Intent

People are in a hurry. The page should answer "can I see the Moon, and where?" in one glance and
keep everything else one click away. Every existing function stays.

## Goals (from the brief)

1. **Settings panel:** a smaller Search button; compact, short-label or icon buttons with
   tooltips; glass buttons that turn opaque on hover; coordinates and elevation in a collapsed
   "Manual location" drawer; the timeline moves into the panel, with an Expand control.
2. **Less text:** no unrequested explanations; a short tooltip after about 600 ms of hover on
   every technical term; data-source credits in an About section.
3. **Panels:** Moon, Location and Time replace the six cards; a new Viewing verdict line; the same
   colour for a value and its chart line; a show/hide toggle per panel in the settings. Viewing
   verdict and Moon open by default, the others collapsed.
4. **Moonlight:** when the Moon is up and well lit, a subtle light on the side of each glass panel
   that faces the Moon's on-screen direction, scaled to the illumination.

Constraints: uncluttered, nothing lost, usable on phones.

## Answers to the open questions _(my call, all four)_

1. **Credits.** The map keeps its own credit line (© OpenStreetMap, OpenFreeMap, OpenMapTiles,
   MapLibre): the OpenStreetMap licence requires it on the map. Search results show a one-line
   "© OpenStreetMap contributors, via Photon" only while results are listed, where that data
   appears. Every other credit moves to About. This keeps CLAUDE.md's "attribution where its data
   appears" for OSM; for the elevation (Open-Meteo, CC BY 4.0) and the Moon photo (NASA), the About
   section is the credit. _The user should confirm this reading of CLAUDE.md._
2. **Viewing verdict without weather.** It uses the Moon's altitude and illumination and the Sun's
   altitude (is it dark?). A short line under it says clouds are not included yet. M4 adds the
   forecast.
3. **Tooltips on touch screens.** A tap on a term opens its tooltip; a second tap, a tap elsewhere
   or Escape closes it. Keyboard focus opens it at once.
4. **Expanded timeline.** On tablets and desktops, Expand moves the timeline out of the settings
   into a full-width panel right under the map (a wider chart, a finer slider). On phones the
   settings sheet is already full-width, so there is no Expand control.

## Approaches considered

- **Panels: one disclosure state per panel** _(chosen)_. The settings switches and the panel's own
  header toggle the same open/collapsed state; a collapsed panel keeps a one-line header with a
  summary ("Paris", "21:00, Wed 23 Dec"), so nothing disappears without a trace. The alternative,
  separate "hidden" and "collapsed" states, gives two controls that disagree.
- **Timeline: one instance, moved between two places** _(chosen)_, with the same "render once into
  a node, move the node" technique the settings already use. The span, the open table and focus
  survive Expand. Two separate timelines would lose that state on every switch.
- **Tooltips: the Popover API** _(chosen)_. A `popover="manual"` element opens in the top layer,
  so it is never clipped by the scrolling settings panel and still shows above the phone sheet
  (a modal `<dialog>`). A CSS-only tooltip is clipped by `overflow: auto`; a body-level portal
  sits under the modal sheet.
- **Moonlight: CSS variables on the shell** _(chosen)_. Two variables (direction, strength) drive
  a gradient edge and a faint inner wash on every glass surface. No per-panel JavaScript.

## Design

### Settings panel (desktop panel and phone sheet share it)

In order:

1. **Find a place:** the search field with a magnifier icon button (tooltip "Search").
2. **Manual location ▸** (`<details>`, closed): latitude, longitude, elevation; buttons "Apply"
   and "Look up" (tooltips "Use these coordinates", "Look up the ground elevation"). No
   explanation of elevation: the label is a term with a tooltip.
3. **Date and time:** date, time, "Now"; one line with the zone and UTC offset. The DST notices
   stay: they are feedback, not explanation.
4. **Timeline:** the span (6 h, Day, Week), the window, the chart, the slider, icon buttons for
   previous / next (tooltips "Previous day", …) and "Now"; "Show as a table". Expand icon on
   tablets and desktops.
5. **Panels:** four switches: Viewing verdict, Moon, Location, Time.
6. **Display ▸** (`<details>`, closed): view (2D / 3D, disabled with a tooltip), layers
   (disabled, tooltip), refraction (switch; "refraction" is a term), units.
7. **About ▸** (`<details>`, closed): every data-source credit and the Moon image credit.

The page footer goes away (its credits are in About).

### Buttons

- All buttons: translucent glass (white at 8 %, 12 px blur, hairline border, moonlight text);
  opaque `--solid-raised` fill on hover; the focus ring is unchanged. The primary action of a form
  (Apply) has an earthshine border instead of a filled background.
- Icon buttons get a tooltip with their name (visual only: the accessible name is the
  `aria-label`). Text buttons are one word where possible: Search → icon, "Use these
  coordinates" → Apply, "Look up elevation" → Look up, Dismiss → close icon, Previous / Next →
  chevrons.
- Targets stay 44 px.

### Panels (below the map)

```
≥ 768 px                                    < 768 px
┌ (expanded timeline, when expanded) ────┐  verdict
├ Viewing verdict ───────────────────────┤  Moon
├ Moon (2fr) ──────────┬ Location (1fr) ─┤  Location
│                      ├ Time ───────────┤  Time
```

- **Viewing verdict:** one line, e.g. "Great night to see the Moon: 43° up in the east, 100 %
  lit." or "Poor time to see the Moon: it is below the horizon. Try Thu 24 Dec, 17:40", where
  the time is a button that sets it. A small line under it: "Clouds are not included yet: the
  forecast comes later."
- **Moon:** altitude and azimuth (the 40 px readout) with the sky dial; above/below the horizon;
  phase disk, % lit and phase name; rise, transit and set with their colour bars; distance and
  apparent size. "More details" (closed) holds RA/Dec and the phase angle.
- **Location:** place name, latitude and longitude, ground elevation (or "not known yet"). The
  time zone is in the Time panel only.
- **Time:** local date and time, time zone and UTC offset, the same instant in UTC, and the sky:
  Daylight, Twilight or Night.
- **Panel component** (`features/shared/Panel.tsx`, replaces `Card`): a glass `<section>`; its
  header is a button (`aria-expanded`) with the title, a summary while collapsed and a chevron.
  The error boundary from `Card` moves into it unchanged.
- **State:** `panels: Record<'verdict' | 'moon' | 'location' | 'time', boolean>` in the store,
  saved in `localStorage` like the units (a view preference, not part of the link).

### Viewing verdict rules _(my call)_

- **Sky:** Daylight when the Sun's geometric altitude is above −0.833°; Twilight down to −6°
  (civil); Night below −6°.
- **Poor:** the Moon below 5° altitude ("low", or "below the horizon" under 0°), or less than
  10 % lit.
- **Great:** not poor, not daylight, at least 15° up and at least 50 % lit.
- **Good:** anything else (including "up in daylight: pale but visible").
- **"Try …":** when poor, the first time in the next 30 days that is great (falling back to good
  at night), searched hourly then refined to 10 minutes. A search from a later start inside the
  same poor stretch reuses the answer, so scrubbing costs nothing. If nothing qualifies (polar
  summer): "No good time in the next 30 days."
- New core function, test-first: `sunAltitude(observer, instant)`, astronomy-engine, geometric.

### Colour coding

- One meaning per colour everywhere: moonlight = the Moon now and its altitude line; earthshine =
  moonrise; dusk = moonset. The chart's "now" line becomes moonlight (it was earthshine, the
  moonrise colour).
- The chart marks each moonrise and moonset in the window with a dot in its colour on the horizon
  (6 h and Day views also print "Rise" / "Set" beside it). The Moon panel's rise and set values
  carry the same colour bar, as on the map legend. Text stays in text colours.

### Moonlight on the glass

- Strength = illuminated fraction × ramp(altitude 0° → 5°), and 0 below 20 % lit
  (`features/shared/moonGlow.ts`, tested). Direction = the Moon's azimuth (the map is north-up).
- The shell sets `--moon-light` (0–1), `--moon-az` and the screen direction `--moon-dx` /
  `--moon-dy`, rounded to hundredths and whole degrees so most slider steps change nothing. Each
  glass surface draws a 1.5 px inset edge (up to 45 % moonlight) and an inner wash (up to 6 %)
  from the side facing the Moon.
- Off for `forced-colors`; no animation (it only changes with the time).

### Tooltips

- `Tip` (`features/shared/Tip.tsx`): wraps a trigger; opens after 600 ms of mouse hover, at once
  on keyboard focus, on tap for touch; closes on leave (with a short grace so the pointer can
  move onto it), blur, Escape or scroll. Placed above the trigger, flipped below near the top
  edge, kept inside the viewport.
- `Term`: a focusable, dotted-underlined term whose tooltip is its accessible description
  (`aria-describedby`).
- Definitions live in one file (`features/shared/terms.ts`).

## Non-goals

- Weather in the verdict (M4). Changing the map or the 3D plans. Putting panel or timeline state
  in the URL.

## Testing

- Core (TDD): `sunAltitude` against almanac values (London's solstice sunrise, equator noon at
  the equinox, midnight sun and polar night at Tromsø).
- Core: the verdict rules and the next-good-time search (`core/astro/viewing.ts`). Features: the
  search's reuse while scrubbing, moonlight strength.
- e2e: existing specs updated to the new structure; new checks for the verdict's "Try" button,
  panel toggles, Expand, a term tooltip, and the Manual location drawer. Screenshots in
  `docs/screenshots/refinement/`, zero console errors, contrast script at ≥ 4.5:1.

## Changes made while building

- **Layout:** Location and Time stack in one column beside the Moon panel, and the expanded
  timeline sits between the map and the verdict (the diagram above shows the built layout).
- **Weather card removed:** it only said the forecast was not connected yet; the verdict's note
  ("Clouds are not included yet: the forecast comes later.") says that now.
- **Sky in core:** `skyOf(sunAltitude)` (Day / Twilight / Night) lives in `core/astro/sun.ts`
  beside `sunAltitude`, because both the verdict and the Time panel need it and features may not
  import each other.
- **Elevation lookup errors** show inside the Manual location drawer, next to "Look up"; the
  Location panel shows "Not known: computed for sea level" instead of the error text.
- **Timeline in the settings is a labelled group,** not a region: the expanded dock is the only
  "Timeline" landmark, so screen-reader landmark lists don't show two.
- **Grids use `minmax(0, 1fr)`:** with plain `1fr` the chart's measured width fed back into its
  own column (min-content), so after Expand → Collapse the settings panel stayed wide.
- **Axis labels are all centred on their tick,** the first one included, so label thinning
  treats every label alike at narrow widths.
- **Tooltips also close** on window resize and on a tap or click outside.

### After `/simplify` and `/code-review`

- **Verdict rules and the search moved to core** (`core/astro/viewing.ts`, tested to 100 %): they
  are astronomy, and photo planning (M6) will want them. The feature keeps only the reuse while
  scrubbing (`cachedNextGoodTime`): keyed on the search's first 10-minute mark (so a step back
  inside the same 10 minutes, or a "no good time" answer, is reused too), and reused for a later
  start only when the answer was great; a good fallback answer may be beaten by a great one a
  later start can reach.
- **The Sun's altitude is part of the shared sky** (`moonSkyAt`), computed once per instant for
  the verdict and the Time panel. The Day timeline reuses the shared sky's moonrise and moonset
  search instead of repeating it.
- **One error boundary for every computed view** (`ComputeBoundary`): the panels, the timeline
  and the moonlight. A failed calculation shows a short message in its place, never a blank page.
- **One name per panel** (`PANEL_TITLES`) for its header and its switch; **one label per icon
  button** (`IconButton`) for its name and its tooltip.
- **Buttons inside glass panels have no blur of their own** (the panel already blurs what is
  behind); the map buttons and the north mark keep theirs, with the reduced-transparency
  fallback.
- **Moonlight variables are rounded** (hundredths, whole degrees) and the gradient angle comes
  from `--moon-az` in CSS, so most slider steps restyle nothing.
- **The Elevation term sits outside the field's label**, so tapping it on a phone shows the
  definition without opening the keyboard.
- **"Poor: only 4.6° above the horizon"** keeps one decimal: rounded, it read "only 5°", the very
  limit it fails.
- **Closing the expanded timeline** returns focus to the Expand button, or to "Show settings"
  when the settings are collapsed.
