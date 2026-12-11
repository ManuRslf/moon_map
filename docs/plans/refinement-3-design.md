# UI refinement, round 3: map-first layout — design

Status: **layout agreed in chat** (2026-12-11: the user's hand-drawn mock, "b" for two pills,
"perf" for the playback). This document awaits the user's approval; the plan follows it.
Calls the user did not make are marked _(my call)_.

## Why

The user, with a mock (desktop and phone): "it is not intuitive at all. When someone lands on
the website I want it to be simple and it's the choice of the user to expand more detail. On
phone when location is expanded, and when the user is using the timeline, the map should be
visible somewhere."

## Goals

- The first screen is the map, full screen, with only: the place, the time, the verdict, a
  small Moon summary, the gear and the map controls.
- Everything else (search, manual location, date, timeline, Moon details, settings) is one tap
  away, and closed until the user opens it. Every visit starts with everything closed.
- While the place or the time is open, part of the map stays visible, so the Moon can be seen
  moving while the timeline is scrubbed.

## Non-goals

- New features. Weather (M4) and the 3D view (M5) only need room to fit later (below).
- Changing the map's lines, the astronomy, the URL, or what the Moon details contain.

## Anti-goals

- A first screen that needs explaining, or more than one thing open by default.
- A panel that hides the whole map on a phone while the place or time is being changed.

## Approaches (time placement)

- A: time inside the place pill (`📍 Geneva · Thu 21:00 ⌄`): one control, one long panel.
- **B (picked by the user):** two pills, `📍 Geneva ⌄` and `🕘 Thu 21:00 ⌄`, each opening a
  short panel of its own.
- C: a thin timeline always visible along the bottom of the map: quickest to scrub, but not
  simple on landing.

## Design

```
Desktop and tablet (≥ 768 px)                                   Phone (< 768 px)
┌─────────────────────────────────────────────────────────┐   ┌──────────────────────┐
│ [📍 Geneva ⌄] [🕘 Thu 21:00 ⌄]  Great night to see    ⚙ │   │[📍 Geneva⌄][🕘 21:00⌄]⚙│
│ ┌────────────────────┐          the Moon: 43° up…     + │   │                    + │
│ │ ◐ 43° E · 100% lit │                                − │   │        map         − │
│ │ ━ Moon now          │                               ➤ │   │┌────────────────────┐│
│ │ ─ Moonrise 15:56    │        map, full screen       N │   ││ Great night…  ⓘ    ││
│ │ ─ Moonset 08:26     │                                 │   ││ ◐ 43° E · 100% lit ││
│ │ Show more ⌄         │                       © credits │   ││ Show more ⌃        ││
│ └────────────────────┘                                  │   │└────────────────────┘│
└─────────────────────────────────────────────────────────┘   └──────────────────────┘
```

- **Map:** fills the viewport; the page itself no longer scrolls. The Moon photo background
  (MoonBackdrop) goes: the map covers it _(consequence of the layout; its credit leaves About)_.
- **Place pill** (`📍` + place name, or the coordinates; ellipsis when long): opens search and
  manual location with elevation, as today ("Use my location" stays in the map controls). The
  panel drops down under the pills on every size _(my call: on phones, search sits above the
  on-screen keyboard and half the map stays visible)_.
- **Time pill** (`🕘` + short date and time in the place's zone, e.g. "Wed 23 Dec, 21:00"):
  opens date, time, Now and the timeline. Desktop: drops down under the pills. Phone: a sheet
  from the bottom, at most half the screen, so the map stays visible above while scrubbing. The
  summary card steps aside while it is open.
- Only one of the two panels is open at a time; Esc, the pill again, or a tap on the map closes
  it.
- **Verdict:** desktop, a headline over the top of the map between the pills and the gear
  (wrapping, legible on any tiles); phone, the first line of the summary card. The "Try …"
  button and the ⓘ clouds caveat come with it.
- **Summary card** (desktop: top left under the pills; phone: bottom): phase disc, altitude and
  compass direction, % lit, and the map key with the event times (Moon now, Moonrise, Moonset)
  _(my call: the legend joins the card, so nothing else sits on the map)_. "Show more" grows it
  into today's Moon details (readouts, sky dial, phase, distance, size, rise and set, More
  details): desktop, down the left side, scrolling inside; phone, a sheet up to about two
  thirds of the screen.
- **Gear:** as now, minus "Wide timeline below the map" and "Moon panel open" (the time pill and
  "Show more" replace them). Verdict shown, moonlight and units stay remembered; open panels are
  never remembered.
- **Map controls:** unchanged, under the gear. The map's credit line stays visible at the
  bottom right _(required by the OpenStreetMap/OpenFreeMap licences and CLAUDE.md)_.

### What the mock didn't show, added _(my calls)_

- **The observer stays visible:** the map pads its camera by whatever covers it (the card or an
  open panel on the left on desktop; the card or a sheet at the bottom on phones), so the
  observer is centred in the free part of the map, as it is today with the left panel.
- **Notices** (bad link parameters) appear at the top centre, under the pills.
- **If the map can't load** (offline), the screen still works: a dark night-sky background, the
  "map unavailable" message, and the pills, verdict and card as usual.
- **Keyboard and screen readers:** the pills are buttons that open labelled panels; focus moves
  into an opened panel and back to its pill on close; reading order is pills, verdict, card,
  map controls, gear. A skip link goes to the Moon details.
- **Room for what's coming:** weather (M4) becomes a line in the summary card; the 3D view (M5)
  is already the View switch in the gear. Nothing is built for them now.

## Removed

- The Place and time panel and its icon rail (desktop), the bottom bar and sheet (phone).
- The expanded timeline dock and `timelineExpanded`; `PANEL_IDS`/`moon-map:panels`.
- The verdict strip and the Moon panel below the map (their contents move as above).
- MoonBackdrop and its photo assets.

## Left to the builder

- Exact sizes, spacing, animations (reduced motion respected) and the verdict's behaviour on
  narrow desktops (it may move under the pills when there is no room beside them).
- Reusing today's components (PlaceSearch, CoordinatesForm, DateTimePicker, Timeline,
  MoonPanel's body, Verdict line, Tip, popover placement) rather than rewriting them.

## Testing

- e2e specs rewritten for the pills, the card and the sheets; one new phone spec: with the time
  sheet open, the observer and the Moon marker are still on screen.
- Screenshots in `docs/screenshots/refinement-3/` (desktop, iPad landscape and portrait,
  phone: landing, place open, time open, Show more open), contrast ≥ 4.5:1, zero console
  errors. The user checks it on the iPad.
