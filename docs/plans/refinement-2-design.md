# UI refinement, round 2: design

Status: **approved in chat** (2026-12-10: "go with A", plus icons from an open-source pack;
later in the same turn: no outline box on buttons, rename "Settings", a gear for the settings,
and the iPad date/time overlap).
Same branch as round 1 (`ui-refinement`). Calls the user did not make are marked _(my call)_.

## What the user said (after seeing round 1)

- "Where is the light effect on the map with bright moon?"
- "Buttons are too big and sad."
- "The panels are occupying a lot of space while closed."
- "Information are a bit everywhere."
- "View verdict panel opening is unnecessary."
- "For buttons, I prefer icons from a very fancy open-source icon pack than long text."
- Access from an iPad on the local Wi-Fi (served from this computer; no code change).
- "I even prefer if you just keep icon/text on button and don't add outline box."
- "Rename settings other name and create a setting on top right (icon button obviously) and
  there you have everything about the customization of panel etc."
- "On iPad, on the panel on the left, date and time boxes are overlapping."

## Approaches offered, and the pick

- **A (picked):** below the map, only the verdict line and one Moon panel. Location and Time
  panels go; their details move into the Moon panel's "More details". Least to scan, nothing said
  twice.
- B: map fills the screen, verdict and Moon readout float on it as glass cards. App-like, but
  covers more map.
- C: keep the panels, closed ones shrink to chips in a row.

## Design

```
┌ map ───────────────────────────────────────────────┐
│ [Place and time]  soft moonlight         [⚙] [+−]  │
└────────────────────────────────────────────────────┘
┌ ◐ Great night to see the Moon: 43° up in the east, 100% lit.  ⓘ ┐   verdict: no header
└──────────────────────────────────────────────────────────────────┘
┌ Moon over Paris ────────────────────────────────────────────── ⌃ ┐
│ Altitude, azimuth, dial · phase · distance · rise and set        │
│ ▸ More details: RA/Dec, phase angle, coordinates, elevation,     │
│   time zone, UTC, day or night                                   │
└──────────────────────────────────────────────────────────────────┘
```

- **Verdict:** a glass strip, no header. Shown by default; a switch in Settings hides it. The
  clouds caveat moves into an ⓘ tooltip. The "Try" button becomes a calendar icon with the time.
- **Moon panel:** titled "Moon over {place}" (or the coordinates), so the place is named once on
  the page. It still collapses from its header _(my call: useful to see more map)_. "More
  details" gains the old Location and Time contents. The app composes them in (features don't
  import each other): `place` provides the location rows, `timeline` the time rows.
- **Place and time** _(my call on the name: it is what the panel holds)_: the left panel (and
  the phone's bottom sheet) was "Settings". It keeps only search, manual location, date and time,
  and the timeline. Phone bar button: "Change place and time" (pencil).
- **Settings menu (gear, top right of the map):** a popover (Popover API, `popover="auto"`: Esc
  and a click outside close it, Tab goes from the gear into it), placed under the gear. It holds
  everything about how the app looks:
  - Panels: Viewing verdict (shown), Moon panel open, Wide timeline below the map (tablets and
    up). Same state as the panels' own controls.
  - Effects: Moonlight (map glow and lit glass edges) _(my call: a switch for the new effect)_.
  - View, Layers, Refraction, Units (the old "Display" drawer, now without a drawer).
  - About (credits), still a drawer.
    Verdict and moonlight choices are kept in this browser, like the units. The map's own controls
    move down one row to make room.
- **Map legend** _(my call)_: shows only the key (line style and name, with the event time);
  the full sentences ("Moonset 08:26, 314.4° NW") stay for screen readers. The Moon panel shows
  the numbers.
- **Moonlight on the map:** a soft radial glow entering the map from the edge the Moon is on,
  scaled by the same strength as the glass (lit fraction × altitude fade-in, none below 20 % lit
  or under the horizon). Screen blend over the dark map, under the controls. The glass edge on
  the panels stays.
- **Icons:** [Phosphor Icons](https://phosphoricons.com) (MIT), duotone weight _(my call: the
  two-tone fill gives the buttons colour without text)_. Package `@phosphor-icons/react` 2.1.10
  (May 2025), per-icon imports so only the icons used are bundled. Every icon goes through
  `shared/icons.tsx`.
- **Buttons:** icon buttons shrink from 44 px to 32 px, with no box at all (the user's
  request): just the icon, a faint round highlight on hover. Over the map a dark halo keeps the
  icons readable. The touch area stays 44 px (an invisible margin), for the iPad. Text buttons
  become icons with tooltips: Now (clock), Apply (check), Look up elevation (mountains),
  Settings (gear). The drawers get an icon beside their names. A button's tooltip closes when it
  is pressed (it would cover what opens), and opens on keyboard focus one task later (focus can
  arrive while another popover is closing, when a popover can't be shown).
- **Date and time on iPad:** the fields sit in two grid columns that can shrink (`minmax(0, …)`),
  so they can never overlap. On iOS/iPadOS only (`@supports (-webkit-touch-callout: none)`) the
  inputs drop the native control look, which ignored `width: 100%` and overflowed onto the
  neighbouring field. Now moves beside the "Date and time" heading, like the timeline's
  Expand button, which gives the two fields the row's full width. _Not reproducible here (no
  iPadOS Safari); to be confirmed on the iPad._

## Non-goals

- Layout B or C. Weather. Changing the map's lines or the 3D plans.

## Testing

- e2e specs follow the new structure (no Location/Time panels; place name in the Moon panel
  title; icon buttons by their names; "Place and time" panel and sheet; the gear's Settings menu
  hides the verdict and the moonlight, and both stay hidden after a reload). Screenshots in
  `docs/screenshots/refinement-2/`, contrast ≥ 4.5:1, zero console errors.
