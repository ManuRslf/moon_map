# M3 design: time slider and the Moon's path across the sky

Status: **approved** by the user on 2026-12-09 ("i approve everything in the m3"), after the
build. The user had asked for M3 to go ahead while they were away ("by continue i mean continue the
milestone"), so the choices below are Claude's own and are marked _(my call)_ wherever the briefs
leave them open.
Implementation plan: [M3-plan.md](M3-plan.md).

## Intent

Let people move through time and see the Moon move. Drag across an evening to find when the Moon
clears the rooftops. Step through a week to see on which nights it is up. Read the Moon's arc
across the sky for the day.

- Original brief: "M3: Time slider (minutes → days), Moon path across the sky."
- Redesign brief (`instructions.md`): the Timeline card is "Moon altitude vs cloud cover, with a
  time slider". Cloud cover arrives in M4, so M3 builds the altitude half of that chart.

## Goals

1. **Timeline card.** It replaces the "Not built yet" empty state.
   - **A Moon altitude chart over a time window.** The x axis is real time, labelled in the
     place's local time. The y axis is altitude from −90° to +90°, and the horizon line is
     emphasised.
   - **A marker at the current instant.**
   - **A time slider aligned with the chart.** Dragging it changes the app's one instant, so
     every card, the map and the URL follow.
2. **Minutes to days.** There are three spans _(my call)_:

   | Span    | Window                                       | Slider step |
   | ------- | -------------------------------------------- | ----------- |
   | 6 hours | local blocks 00–06, 06–12, 12–18 and 18–24   | 1 minute    |
   | Day     | local midnight to midnight                   | 1 minute    |
   | Week    | Monday 00:00 to the next Monday 00:00, local | 10 minutes  |
   - With the arrow keys, the slider steps one minute (or 10 minutes in the week view). PageUp
     and PageDown make bigger jumps.
   - "Previous" and "Next" buttons move to the neighbouring window and keep the local time of
     day. A "Now" button sits beside them.

3. **The Moon's path across the sky.** The Position card's sky dial draws the Moon's path for
   the local day:
   - only the part above the horizon;
   - the same day as the rise and set ticks already on the dial.

   Scrubbing the slider moves the Moon dot along that path.

4. **No lost work while scrubbing.** Dragging the slider must not remount cards or lose focus.
   The URL keeps up without hitting the browsers' `history.replaceState` rate limits.

## Non-goals

- Cloud cover and the forecast (M4).
- Sun altitude and twilight shading on the chart: proposed for M4, where the chart gains its
  weather layer.
- An animated "play" button.
- Putting the span in the URL. The span is a view preference, like the panel state; the URL keeps
  `lat`, `lon`, `elev`, `t`, `refr` and `place`.
- The path on the 2D map, which keeps its rise and set lines (M2), or in 3D (M5).

## Anti-goals

- A chart that disagrees with the numbers. The marker's altitude is the exact
  `moonPosition`, the same value the Position card shows.
- Windows in the browser's time zone, or a day that is always taken as 24 hours. DST days are 23
  or 25 hours long, and the slider covers exactly that.
- A chart that is the only way to read a value.
  - The slider announces the local time and the Moon's altitude at every position.
  - A table view lists the altitudes.
  - The Events card still lists rise, transit and set.
- Losing the slider thumb mid-drag.

## Facts found (2026-12-09)

- **Every card's error boundary is keyed on the instant** (`Card.tsx`, `key={inputs}`). Each time
  change remounts every card's content. A slider inside a card would be replaced on its first
  step, which loses the drag and the focus.
  - **Fix:** reset the boundary when its inputs change instead of remounting it: the
    `resetKeys` pattern, through `getDerivedStateFromProps`.
- **`useUrlSync` calls `replaceState` on every store change.** Browsers rate-limit
  `history.replaceState`: Safari throws after too many calls, and Chrome logs a throttling
  warning. A drag produces dozens of changes a second.
  - **Fix:** a trailing debounce of 250 ms. The first write on load stays immediate.
- **Cost of a position:** `moonPosition` takes tens of µs per call (measured in M1).
  - A day sampled every 10 minutes is 145 positions, about 5 ms.
  - A week sampled every 30 minutes is 337 positions, about 10 ms.
  - Each track is computed once per window and reused while scrubbing inside it.
- **Error from straight segments.** Linear interpolation between samples deviates from the true
  altitude by at most about f″·h²/8. With f″ ≤ 6°/h², that is 0.02° at 10 minutes and 0.2° at
  30 minutes: below one pixel on a chart where 180° spans about 150 px. The marker itself is
  exact.

## Approaches considered

1. **Range input below an SVG chart, with windows derived from the instant.** _(my call;
   chosen)_
   - The window is a pure function of (instant, span, zone). The only new state is the span,
     held in the card.
   - Native `<input type="range">` brings keyboard, touch and screen-reader support for free.
   - The chart is plain SVG in the existing glass style, with no chart library.
2. **A transparent range input covering the whole chart.** Elegant on desktop, but on phones a
   page scroll that starts on the chart would change the time.
3. **A window centred on the instant.** The thumb would always sit in the middle, so dragging
   could not work. Rejected.
4. **A chart library (Recharts, visx).** A new dependency for one line chart with a horizon.
   Rejected: the stack is decided and the chart is small.

## Design

### Core (pure, test-first)

- **`src/core/astro/track.ts`.** `moonTrack(observer, start, end, stepMinutes, { refraction })`
  returns `{ time, azimuthDeg, altitudeDeg }[]`.
  - Samples are taken at `start + k·step`, plus `end` itself. Every sample is `moonPosition`.
  - Throws `RangeError` when the step is not positive and finite, when `end < start`, or when
    there would be more than 5,000 samples.
- **`src/core/time/window.ts`** (Temporal):
  - `timeWindow(instant, span, timeZone)` returns `{ start, end }`, the window that contains the
    instant, using the local blocks in the table above.
  - `adjacentWindowInstant(instant, span, direction, timeZone)` gives the same local time of day
    in the previous or next window. It uses wall-clock arithmetic and is clamped inside that
    window.
  - `localTicks(start, end, timeZone, everyHours)` gives the instants of local wall-clock
    multiples of `everyHours` inside the window. `everyHours` is 1, 3, 6 or 24.
  - Daylight-saving gaps and overlaps are handled explicitly, as in `zone.ts`.

### Features

- **`features/shared/moonTrack.ts`.** `cachedMoonTrack(...)`, a ten-entry cache (the dial, the
  chart, and a week's seven days). The day track is shared by the dial and by the chart's Day
  view.
- **`features/timeline/TimelineCard.tsx`.** It contains, in order:
  1. a segmented span control ("6 hours", "Day", "Week");
  2. a line naming the window, e.g. "Tue 8 Dec 2026";
  3. the chart;
  4. the slider;
  5. the navigation buttons ("Previous", "Now", "Next"; screen readers hear "Previous day",
     "Next week" and so on);
  6. a note: "Local time in Europe/Paris (UTC+1). Cloud cover joins this chart once the weather
     forecast is connected.";
  7. a `<details>` "Show as a table".
- **`features/timeline/AltitudeChart.tsx`.** SVG in pixel units, measured with a ResizeObserver.
  The dataviz skill's mark specs apply:
  - **Single series.** No legend; the card says what is plotted.
  - **Line.** 2 px `--moonlight`, solid above the horizon. Below the horizon it is dashed and
    dimmer, the same convention as the map's line. The split uses two `clipPath`s, so the data
    is never cut into pieces.
  - **Area.** A `--moonlight` wash at about 10 % between the curve and the horizon, above the
    horizon only.
  - **Grid.** Solid hairline gridlines at ±30° and ±60°. The horizon line is stronger and
    labelled "Horizon". The y labels sit in a 3.25 rem gutter left of the plot, and the slider
    is indented by the same gutter, so the plot and the slider share the same horizontal extent.
  - **X labels.**
    - 6 hours: every hour.
    - Day: every 3 hours, thinned to every 6 hours when the labels would collide.
    - Week: day names ("Mon 7") centred in each day.
    - The first label is anchored at its start; the window end has no label.
  - **Current instant.** A vertical `--earthshine` hairline, and a dot of at least 8 px at the
    exact altitude, with a 2 px ring in the surface colour.
  - **Hover layer** (the dataviz default for line charts). A crosshair snaps to the nearest
    sample and shows "21:30, +34.2°". Clicking (or tapping) sets the time to that sample,
    rounded to the slider step. The chart itself is `aria-hidden`; its information is in the
    slider, the table and the Events card.
- **The slider.**
  - Native range; the value is the number of minutes since the window start.
  - `max` = the window length, so the thumb sits exactly under the chart's now-line. The value
    is clamped to the last whole step, so dragging to the end never jumps to the next window.
  - The thumb is 20 px, and the plot is inset by 10 px on both sides so that the thumb sits
    under the marker. The track is 44 px tall for touch.
  - Visually hidden label: "Time on the timeline".
  - `aria-valuetext`: "Tuesday 8 December 2026, 21:30 local time. Moon 34.2° above the horizon."
- **The table view.**
  - Rows: every hour (6 hours, Day) or every 6 hours (Week), on local clock hours.
  - Columns: local time, altitude, azimuth.
  - It is computed only while open.
- **The sky dial** (`features/moon/SkyDial.tsx`) gets a `path` prop.
  - Every sample is projected with r = R·(90 − alt)/90, so points below the horizon fall outside
    the rim.
  - It is drawn as one polyline, clipped to the horizon circle (`clipPath` with a `useId()` id).
  - The stroke is `--moonlight` at reduced opacity, under the rise and set ticks and the Moon
    dot.
  - The compass letters sit just outside the rim, so the path never crosses them.
- **`Card.tsx`.** The boundary resets on input change instead of remounting (see Facts).
- **`useUrlSync`.** Trailing 250 ms debounce, flushed when the page is hidden.

### Testing

- **Core: TDD.**
  - The track equals `moonPosition` at each sample; inclusive end; validation.
  - Windows on ordinary days and on Paris's 23-hour and 25-hour days; Auckland; the Monday
    alignment of weeks.
  - `adjacentWindowInstant` always lands in the neighbouring window, including from 23:30 on a
    25-hour day.
  - Ticks skip the nonexistent hour on DST days.
- **Features.** Pure chart geometry (scales, path strings, nearest sample), and the new
  formatters.
- **e2e: `timeline.spec.ts`.**
  - The slider sets the time in the place's zone (Home and End give 00:00 and 23:59 local, in
    the URL).
  - The DST day has a 23-hour slider.
  - Week view, and Previous/Next.
  - Clicking the chart sets the time.
  - The sky path is drawn.
  - The card keeps focus while scrubbing by keyboard.
  - Zero console errors.

## Left to the builder

Exact spacing and colours, within the glass tokens; tick label sizes; the copy of hints.

## Changes made while building (also Claude's calls)

- **Layout.** The real chart made the Timeline card about 450 px tall. In the second row of the
  approved grid it left the Position and Events cards half empty.
  - On wide screens (≥ 1280 px) the timeline now takes a full-width third row, and Weather spans
    the two rows beside Events. A wider chart also makes the slider finer: about a minute per
    pixel for a day.
  - On tablets, Weather and the timeline each take a full row.
  - Between 1024 and 1279 px nothing changed (Weather sits beside a 2-column timeline).
  - M4 will revisit the forecast column when Weather gets real content.
- **Toolbar.** The span control, the window label and the navigation share one row, which wraps
  on phones.
  - The buttons read "Previous", "Now" and "Next". Screen readers hear "Previous day", "Next
    week" and so on; the window label shows which window on screen.
- **Slider label:** "Time on the timeline", so it doesn't clash with the "Time" input in the
  settings.
- **Altitude labels.** They moved to a gutter left of the plot, and the slider is indented by the
  same amount.
  - Inside the plot, the curve ran under them: as low as 1.6:1 contrast.
  - The gutter is 3.25 rem (52 px at the default font size), measured from a hidden probe
    element, so it grows with the reader's font size.
- **X labels.** They are thinned to an even stride (every 2nd, 3rd, …) when they would collide.
  This applies at phone widths and in the week view.
- **Sky dial.** The compass letters moved just outside the rim, because the path crossed them
  (as low as 1.8:1).
  - A first fix masked the path around the letters, but that erased the path exactly where the
    Moon rises and sets, the part people look for.
- **Footer.** It now has a solid background. The contrast script never scrolled the page before,
  so the redesign audit had missed footer credits at 2.2:1 over the bright part of the photo.
  Pre-existing, but fixed here.
- **Global input style.** It is opt-in by input type (text, search, number, date, time), so it
  no longer touches range inputs.

### After the code review (8 findings, all fixed)

- **Right edge of the chart.** A click on the last sample used to jump to the next window
  (Sunday 00:00 on a Saturday). It now stays on the window's last step. An e2e test covers this,
  and it fails when the clamp is removed.
- **Slider scale.** The slider's maximum is now the whole window (1380 minutes on the 23-hour
  day), so the thumb sits exactly under the chart's now-line. The value is clamped to the last
  whole step, and offsets round down.
- **Tables follow local hours.** Rows come from the same local ticks as the axis, so a DST week
  still lists 00:00, 06:00, 12:00, 18:00. The 6-hour table is now hourly (6 rows) instead of
  every 30 minutes (12 rows): the rows now come from the same whole-hour local ticks as the axis.
- **Hover readout.** It is forgotten when the window changes, so it never shows a time from the
  previous window.
- **URL.** The 250 ms debounced write is flushed when the page is hidden or closed, so the last
  scrub step is never lost.
- **Card reset.** A failed card now also retries when only the elevation changes (pre-existing).
