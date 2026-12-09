# M3: time slider and sky path — implementation plan

> For agentic workers: follow superpowers:executing-plans, task by task. Steps use checkbox
> (`- [ ]`) syntax for tracking.
> Execution: native, in the main session, on the branch `m3-time-slider`. The user is away and
> approved [M3-design.md](M3-design.md) after the build.
> Where the build departed from this plan (slider `max`, table rows, label gutter, the dial's
> letters), the design's "Changes made while building" section is the record.

**Goal.** The Timeline card becomes a Moon altitude chart for a 6-hour, 1-day or 1-week window,
with a time slider that drives the app's instant. The sky dial draws the Moon's path for the day.

**Architecture.**

- Pure functions in core, built test-first:
  - `core/astro/track.ts` samples Moon positions;
  - `core/time/window.ts` handles local windows, neighbouring windows and ticks.
- `features/shared/moonTrack.ts` caches tracks.
- `features/timeline` draws the chart and the slider, and writes the instant to the store.
- `features/moon/SkyDial` draws the path.

**New dependencies.** None.

**Spec.** [M3-design.md](M3-design.md), [../../CLAUDE.md](../../CLAUDE.md).

## Global constraints

- Everything from M1 and M2 still applies:
  - core is pure: no DOM and no `Date.now()`;
  - UTC instants internally, with local time only through Temporal in the place's zone;
  - never loosen a tolerance;
  - features talk only through the store;
  - named exports;
  - no `any`.
- Every Moon angle comes from `moonPosition` (astronomy-engine, topocentric). Nothing is
  approximated; straight lines between samples are only drawing.
- The URL parameters stay `lat`, `lon`, `elev`, `t`, `refr` and `place`. The span is not in the
  URL.
- Copy is in sentence case. A no-break space goes between a number and its unit. The minus sign
  is U+2212.
- `instructions.md` is the user's: never format, stage or commit it.
- Chart: follow the dataviz mark specs in M3-design.md (2 px line, hairline solid grid, dot of at
  least 8 px with a surface ring, about 10 % area wash, no legend for one series).

## Review focus

1. **DST days.**
   - The Day window is 23 or 25 hours long.
   - The slider's `max` follows the real length.
   - The labels show the real local hours: no 02:00 on a spring-forward day.
2. **Scrubbing.**
   - Focus and the drag survive every step (no remount).
   - The URL updates only after the drag stops.
   - No console warning about history throttling.
3. **Window edges.**
   - End gives the last minute of the window, never the next window.
   - Next from 23:30 on a 25-hour day lands on the next day.
4. **A shared link with seconds** (`t=…T12:00:30Z`) or an off-step instant in the week view.
   The slider shows the nearest step, and the instant does not move until the user does
   something.
5. **Places where the Moon never rises or never sets that day** (high latitude). The dial draws
   no path, or a full circle, without errors. The chart stays entirely on one side of the
   horizon.

---

### Task 1: scrubbing infrastructure (boundary reset, debounced URL)

**Files:** modify `src/features/shared/Card.tsx` and `src/app/useUrlSync.ts`.

**Interfaces.** Produces `CardBoundary` with props `{ inputs: string; children }` (no `key`), and
`useUrlSync()` with the same signature as before.

- [ ] `CardBoundary`: its state holds `{ failed, inputs }`. `getDerivedStateFromProps` returns
      `{ failed: false, inputs }` when `props.inputs` changes. `Card` passes `inputs` instead of
      using it as `key`.
- [ ] `useUrlSync`: write immediately on mount, then use a trailing 250 ms debounce on store
      changes. Clear the timer on unmount.
- [ ] Run `pnpm typecheck && pnpm test && pnpm e2e`. Expected: all green (the e2e URL assertions
      already retry).

### Task 2: `moonTrack` (core, TDD)

**Files:** create `src/core/astro/track.ts` and `src/core/astro/track.test.ts`.

**Interfaces.** Produces:

```ts
export interface TrackPoint {
  time: Date;
  azimuthDeg: number;
  altitudeDeg: number;
}
export function moonTrack(
  observer: Observer,
  start: Date,
  end: Date,
  stepMinutes: number,
  options: { refraction: boolean },
): TrackPoint[];
```

- [ ] Write the failing tests:
  - `samples every step and ends exactly at end`: 00:00 to 01:00 with a 10-minute step gives 7
    points, the first at `start` and the last at `end`.
  - `adds end when the span is not a multiple of the step`: 00:00 to 00:25 with a 10-minute
    step gives the times 0, 10, 20 and 25 minutes.
  - `each point is moonPosition at its time`: azimuth and altitude are equal (`toBe`) for
    refraction on and off, and the refracted altitudes differ from the airless ones.
  - `start equal to end gives one point`.
  - `rejects a bad step, a reversed window, and more than 5000 samples`: `RangeError` for steps
    of 0, −5 and NaN, for `end < start`, and for 1 minute over 4 days.
- [ ] Run `pnpm vitest run src/core/astro/track.test.ts`. Expected: FAIL (module not found).
- [ ] Implement it. Loop over integer `k` (not by adding floats) and stop at `end`.
- [ ] Run it again. Expected: PASS, with core coverage still at or above the threshold.

### Task 3: local windows and ticks (core, TDD)

**Files:** create `src/core/time/window.ts` and `src/core/time/window.test.ts`.

**Interfaces.** Produces:

```ts
export type TimeSpan = '6h' | '1d' | '7d';
export function timeWindow(
  instant: Date,
  span: TimeSpan,
  timeZone: string,
): { start: Date; end: Date };
export function adjacentWindowInstant(
  instant: Date,
  span: TimeSpan,
  direction: 1 | -1,
  timeZone: string,
): Date;
export function localTicks(
  start: Date,
  end: Date,
  timeZone: string,
  everyHours: 1 | 3 | 6 | 24,
): Date[];
```

- [ ] Write the failing tests (Europe/Paris unless stated):
  - `day window is local midnight to midnight`: 2026-03-28T12:00Z gives 2026-03-27T23:00Z to
    2026-03-28T23:00Z.
  - `spring-forward day lasts 23 hours`: 2026-03-29T12:00Z gives 2026-03-28T23:00Z to
    2026-03-29T22:00Z.
  - `fall-back day lasts 25 hours`: 2026-10-25T12:00Z gives 2026-10-24T22:00Z to
    2026-10-25T23:00Z.
  - `6-hour blocks follow the local clock`: 2026-03-28T17:30Z (18:30 CET) gives 17:00Z to
    23:00Z. On 2026-03-29, the 00–06 block runs from 2026-03-28T23:00Z to 2026-03-29T04:00Z
    (5 hours).
  - `week runs Monday to Monday`: Thursday 2026-12-10T12:00Z gives 2026-12-06T23:00Z (Monday 7
    December, 00:00 CET) to 2026-12-13T23:00Z. A Monday 00:00 instant starts its own week.
  - `Pacific/Auckland day`: 2026-12-09T03:00Z gives 2026-12-08T11:00Z to 2026-12-09T11:00Z.
  - `adjacentWindowInstant keeps the local time`: day +1 from 2026-03-28T20:30Z (21:30 CET)
    gives 2026-03-29T19:30Z (21:30 CEST). Week −1 gives the same weekday and time 7 days
    earlier.
  - `adjacentWindowInstant lands in the neighbouring window from window edges`: for every span,
    and for instants at the start, at end − 1 minute, at 23:30 on 2026-10-25 and at 05:30 on
    2026-03-29, `timeWindow(result).start` equals the current window's `end` for +1, and
    `timeWindow(result).end` equals the current `start` for −1.
  - `localTicks every 3 hours on the spring-forward day`: from the 2026-03-29 window, the local
    labels are 00, 03, 06, 09, 12, 15, 18 and 21. There is no 02:00. Ticks at `start` are
    included; the tick at `end` is excluded.
  - `localTicks every hour skips the missing hour`: 24 → 23 ticks on 2026-03-29. On 2026-10-25,
    02:00 occurs twice and there are 25 ticks.
  - `localTicks daily`: midnights only, 7 for a week window.
- [ ] Run `pnpm vitest run src/core/time/window.test.ts`. Expected: FAIL.
- [ ] Implement it with `Temporal.ZonedDateTime` (`startOfDay`, `with`, PlainDateTime `add` plus
      `toZonedDateTime(tz, { disambiguation: 'compatible' })`). Ticks: walk the local dates of
      the window and every hour that is a multiple of `everyHours`, resolve each with
      `compatible`, keep those in `[start, end)` and dedupe by epoch ms.
- [ ] Run it again. Expected: PASS.

### Task 4: shared track cache and the sky dial path

**Files:**

- Create `src/features/shared/moonTrack.ts` and `moonTrack.test.ts`.
- Modify `src/features/moon/SkyDial.tsx`, `SkyDial.module.css` and `PositionCard.tsx`.

**Interfaces.**

- Consumes `moonTrack` (Task 2).
- Produces:

  ```ts
  cachedMoonTrack(
    observer: Observer,
    startMs: number,
    endMs: number,
    stepMinutes: number,
    refraction: boolean,
  ): readonly TrackPoint[]
  ```

  The cache keeps four entries keyed by value. It also exports `DAY_TRACK_STEP_MINUTES = 10`.

- `SkyDial` gets the prop `path: readonly TrackPoint[]`.

- [ ] Tests:
  - `same inputs return the same array`;
  - `a fifth window evicts the oldest`.
- [ ] `SkyDial`:
  - one `<polyline data-testid="sky-path">` through all projected points, clipped by
    `<clipPath id={useId()}><circle r={R}/></clipPath>`;
  - drawn after the rings and before the ticks and the Moon dot;
  - stroke `--moonlight`, 1.5 px, opacity about 0.55, `fill: none`, round joins.
- [ ] `PositionCard` passes the day track: `localDayBounds(instant, timeZone)` with
      `DAY_TRACK_STEP_MINUTES`.
- [ ] `pnpm typecheck && pnpm test` green.

### Task 5: chart geometry and formatters

**Files:**

- Create `src/features/timeline/chartGeometry.ts` and `chartGeometry.test.ts`.
- Modify `src/features/shared/format.ts` and `format.test.ts`.

**Interfaces.** Produces:

```ts
export const PLOT_INSET_X = 10; // = slider thumb radius
export interface ChartFrame {
  width: number;
  top: number;
  height: number;
  startMs: number;
  endMs: number;
}
export function xOf(frame: ChartFrame, ms: number): number;
export function msAt(frame: ChartFrame, x: number): number; // clamped to [startMs, endMs]
export function yOf(frame: ChartFrame, altitudeDeg: number): number; // +90 → top, −90 → top+height
export function linePath(frame: ChartFrame, points: readonly TrackPoint[]): string; // "M x,y L …", 1 decimal
export function nearestPoint(points: readonly TrackPoint[], ms: number): TrackPoint | undefined;
// format.ts
export function formatShortDate(instant: Date, timeZone: string): string; // "Tue 8 Dec 2026"
export function formatWeekdayDay(instant: Date, timeZone: string): string; // "Tue 8"
```

- [ ] Tests:
  - `xOf maps start and end to the insets`;
  - `msAt inverts xOf and clamps`;
  - `yOf puts the horizon in the middle`;
  - `linePath rounds to one decimal`;
  - `nearestPoint picks the closer sample and handles an empty track`;
  - the formatters in Paris and Auckland.
- [ ] Implement, then `pnpm test` green.

### Task 6: Timeline card (chart, slider, navigation, table)

**Files:**

- Create `src/features/timeline/AltitudeChart.tsx` and `AltitudeChart.module.css`.
- Create `src/features/timeline/TimeSlider.tsx` and `TimeSlider.module.css`.
- Create `src/features/timeline/AltitudeTable.tsx`.
- Create `src/features/timeline/useElementWidth.ts`.
- Modify `src/features/timeline/TimelineCard.tsx` and add `TimelineCard.module.css`.

**Interfaces.** Consumes Tasks 3, 4 and 5. Produces no new exports used elsewhere.

- [ ] `TimelineCard`:
  - `useState<TimeSpan>('1d')`;
  - window from `timeWindow(instant, span, timeZone)`;
  - track from `cachedMoonTrack` with steps of 5, 10 and 30 minutes for 6h, 1d and 7d;
  - span segments use `controls.module.css` `.segments` with the legend "Time span" (visually
    hidden) and the labels "6 hours", "Day" and "Week";
  - the window label: `formatShortDate(start)` for Day; "…, 18:00 to 24:00" for 6 hours; "Mon 7
    Dec 2026 to Sun 13 Dec 2026" for Week;
  - the zone note and the cloud-cover note (copy in the design).
- [ ] `AltitudeChart({ frame, track, instant, altitudeDeg, ticks, dayBands, onPick })`:
  - an SVG of 160 px: 140 px of plot and a 20 px x-axis band;
  - marks as in the design;
  - `onPointerMove` and `onPointerLeave` show the crosshair; `onClick` calls
    `onPick(nearestPoint.time)`.
- [ ] `TimeSlider`:
  - `min=0`, `max=windowMinutes − step`, `step`, `value=round((instant − start) / 60000)`;
  - `onChange` calls `setInstant(start + value minutes)`;
  - `aria-valuetext` as in the design;
  - CSS: `appearance: none`, a 44 px block, a 4 px track, a 20 px `--moonlight` thumb with a
    `--night` ring, and the focus-visible outline on the thumb.
- [ ] Navigation:
  - "Previous {6 hours|day|week}" and "Next …" call `setInstant(adjacentWindowInstant(...))`;
  - "Now" calls `setInstantToNow()`.
- [ ] `AltitudeTable`: `<details>` with `onToggle` state. Rows come from
      `cachedMoonTrack(observer, start, end, 30 | 60 | 360, refraction)` without the window end.
      Each row is time, signed altitude, then bearing.
- [ ] Check `pnpm typecheck && pnpm lint` (Prettier without `instructions.md`). Then look at it
      in the browser at 1440, 1024 and 390 px.

### Task 7: e2e, checks and docs

**Files:**

- Modify `e2e/timeline.spec.ts` and `e2e/moon.spec.ts` (if needed).
- Modify `README.md`, `.ai/progress.md` and `docs/plans/M3-design.md` (status).
- Add `docs/screenshots/M3/`.

- [ ] e2e, Paris link at `t=2026-03-28T12:00:00Z`:
  - `slider scrubs the time in the place's zone`:
    - the slider's valuetext contains "13:00";
    - Home sets `t=2026-03-27T23:00:00Z`; End sets `t=2026-03-28T22:59:00Z`;
    - the altitude changes;
    - focus stays on the slider after 5 ArrowRight presses.
  - `spring-forward day has a 23-hour slider`: at `t=2026-03-29T12:00:00Z`, `max` is 1379 and End
    gives `t=2026-03-29T21:59:00Z`.
  - `week view steps a week at a time`: "Week" shows "Mon 23 Mar 2026 to Sun 29 Mar 2026"; "Next
    week" gives `t=2026-04-04T11:00:00Z` (13:00 CEST, the same wall time); "Previous week" goes
    back to `t=2026-03-28T12:00:00Z`.
  - `clicking the chart sets the time`: a click at the plot centre gives a valuetext matching
    `/1[12]:\d\d/`.
  - `the dial draws the Moon's path`: `sky-path` has at least 10 points.
- [ ] Full checks: `pnpm typecheck && pnpm lint && pnpm test:cov && pnpm build && pnpm e2e`.
      Zero console errors.
- [ ] Screenshots: the main flow at 1440 × 900, 1024 × 768 and 390 × 844, plus the week view and a
      DST day, saved to `docs/screenshots/M3/`. Rerun the contrast script on the new text.
- [ ] Scrub timing: in the browser, measure the frames during a slider drag and note them
      (software GL caveat).
- [ ] `/simplify`, then `/code-review`. Fix the findings.
- [ ] README "Demo" notes for the timeline, the progress log, and one commit on the branch. No
      push and no merge.
