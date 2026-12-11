# UI refinement round 3 (map-first) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the scrolling page with a full-screen map carrying two pills (place, time), a
verdict headline, a small Moon card with "Show more", and the gear, as in
`docs/plans/refinement-3-design.md`.

**Architecture:** The app shell (`src/app`) becomes a fixed full-viewport map with overlays.
Pill panels are ordinary positioned elements (kept mounted, toggled with `hidden`) whose open
state lives in the store; a transparent scrim closes them. Whatever covers the map reports
itself to the store, and the map pads its camera by the union. Features keep their content
components; the app composes them.

**Tech Stack:** React 19, Zustand 5, CSS modules, MapLibre, Vitest, Playwright (no new
packages).

**Spec:** `docs/plans/refinement-3-design.md`

## Global Constraints

- CLAUDE.md rules hold: TypeScript strict, no `any`, named exports, camelCase.ts /
  PascalCase.tsx, tests colocated; features never import each other (only `features/shared`),
  the app composes; no new packages.
- Phone = `< 768 px` (`useIsTabletUp`); everything at `≥ 768 px` uses the desktop layout.
- Times shown in the place's IANA zone only (`useTimeZone`), never the browser's.
- The map's credit line stays visible; contrast ≥ 4.5:1; zero console errors (the e2e fixture
  enforces it).
- Open panels and "Show more" are never remembered; units, verdict shown and moonlight stay
  remembered as today.
- Never format or commit `instructions.md`. Checks: `pnpm typecheck`, `pnpm exec eslint .`,
  `pnpm prettier --check . '!instructions.md'`, `pnpm test`, `pnpm e2e`.

## Review Focus

- A tap on the map that closes a panel must not move the observer (the scrim takes it) → test
  in Task 6.
- Text typed in search or the manual-location fields survives closing and reopening the panel
  and crossing 768 px (regression of 8bb91f4) → test in Task 6.
- At 390 px with the long default place ("Royal Observatory Greenwich, London, United
  Kingdom"), the pills, gear and card fit: no sideways scroll, the place pill ellipsizes, nothing
  overlaps the gear → test in Task 6.
- Opening the gear while a pill panel is open leaves only one thing open (the panel closes) →
  test in Task 6.
- The map style failing to load still leaves the pills, verdict and card working → test in
  Task 6.

---

### Task 1: Pure helpers (test-first)

**Files:**

- Create: `src/app/mapCover.ts`, `src/app/mapCover.test.ts`
- Modify: `src/features/shared/format.ts`, `src/features/shared/format.test.ts`

**Interfaces:**

- Produces:
  - `type CoverSide = 'top' | 'left' | 'bottom'`
  - `interface MapCover { side: CoverSide; px: number }`
  - `interface Padding { top: number; left: number; bottom: number; right: number }`
  - `paddingOf(covers: Readonly<Record<string, MapCover>>): Padding` — per side the largest
    `px`, rounded, never negative; `right` always 0; `{0,0,0,0}` for no covers.
  - `coverOf(rect: { top: number; right: number; bottom: number }, side: CoverSide, frame:
{ top: number; left: number; bottom: number }): number` — how far the element reaches into
    the map's box `frame` (both viewport rects): `top` → `rect.bottom - frame.top`, `left` →
    `rect.right - frame.left`, `bottom` → `frame.bottom - rect.top`; clamped at 0.
  - `formatPillTime(instant: Date, timeZone: string): string` — "Wed 23 Dec, 21:00".

- [ ] **Step 1: Write the failing tests**

```ts
expect(paddingOf({})).toEqual({ top: 0, left: 0, bottom: 0, right: 0 });
expect(
  paddingOf({
    card: { side: 'left', px: 300.4 },
    place: { side: 'left', px: 420 },
    sheet: { side: 'bottom', px: 380.6 },
    bar: { side: 'top', px: -3 },
  }),
).toEqual({ top: 0, left: 420, bottom: 381, right: 0 });
const viewport = { top: 0, left: 0, bottom: 844 };
expect(coverOf({ top: 500, right: 330, bottom: 700 }, 'bottom', viewport)).toBe(344);
expect(coverOf({ top: 10, right: 330, bottom: 60 }, 'top', viewport)).toBe(60);
expect(coverOf({ top: 900, right: 0, bottom: 950 }, 'bottom', viewport)).toBe(0);
// The map inside a 16 px page margin (today's layout): measured from the map's own edge.
expect(
  coverOf({ top: 32, right: 372, bottom: 400 }, 'left', { top: 16, left: 16, bottom: 600 }),
).toBe(356);
expect(formatPillTime(new Date('2026-12-23T20:00:00Z'), 'Europe/Paris')).toBe('Wed 23 Dec, 21:00');
expect(formatPillTime(new Date('2026-12-23T20:00:00Z'), 'Pacific/Auckland')).toBe(
  'Thu 24 Dec, 09:00',
);
```

- [ ] **Step 2:** `pnpm test` → the new tests fail (not defined).
- [ ] **Step 3:** Implement. `formatPillTime` uses the cached `Intl.DateTimeFormat` pattern of
      `format.ts` (weekday short, day numeric, month short, then `formatClock`).
- [ ] **Step 4:** `pnpm test` → all pass; `pnpm typecheck` clean.

### Task 2: Store and map padding

**Files:**

- Modify: `src/app/store.ts`, `src/features/map2d/MoonMap.tsx`, `src/app/PlaceTimePanel.tsx`,
  `src/app/App.tsx`
- Create: `src/app/useMapCover.ts`

**Interfaces:**

- Consumes: Task 1 `MapCover`, `CoverSide`, `Padding`, `paddingOf`, `coverOf`.
- Produces (store):
  - `openPanel: 'place' | 'time' | null` and `setOpenPanel(panel: 'place' | 'time' | null)`
  - `detailsOpen: boolean` and `setDetailsOpen(open: boolean)`
  - `mapCovers: Record<string, MapCover>`, `mapPadding: Padding` (recomputed with `paddingOf`
    on every change, same object when unchanged), `setMapCover(id: string, cover: MapCover |
null)`
- Produces (hook): `useMapCover(id: string, side: CoverSide): RefCallback<HTMLElement>` —
  ResizeObserver plus window resize; measures against the map region (`id="map-region"`, set by
  `MapRegion`); reports `coverOf(...)` while the element is rendered and
  visible (`checkVisibility()`), `null` when hidden or unmounted.

- [ ] **Step 1:** Add the store fields; keep `mapInsetLeft` for now but stop reading it.
- [ ] **Step 2:** `MoonMap` pads with `mapPadding` everywhere it used `{ left: mapInsetLeft }`
      (initial `setPadding`, the eased padding change, the recentre flight).
- [ ] **Step 3:** `PlaceTimePanel` reports itself with `useMapCover('place-time', 'left')`
      instead of `setMapInsetLeft`; `MapRegion` sets `--map-inset` from `mapPadding.left`.
- [ ] **Step 4:** `pnpm typecheck && pnpm test && pnpm e2e` → all green (layout unchanged).

### Task 3: Feature pieces for the card

**Files:**

- Rename: `src/features/moon/MoonPanel.tsx` → `MoonDetails.tsx`; create
  `src/features/moon/MoonGlance.tsx`
- Rename: `src/features/map2d/MapLegend.tsx` → `MapKey.tsx` (+ its CSS)
- Modify: `src/features/map2d/MapPanel.tsx`, `src/features/verdict/Verdict.tsx`

**Interfaces:**

- Produces:
  - `MoonDetails({ details }: { details: ReactNode })` — today's panel body (Position, Phase,
    Distance, Events, More details) with no Panel wrapper and no title.
  - `MoonGlance()` — one line: small `PhaseDisk`, altitude + compass word (`formatAltitude`,
    `formatBearing`), `% lit`; `data-testid="moon-glance"`.
  - `MapKey()` — the legend list (swatch, visible key, visually hidden rest), unpositioned.
  - `Verdict({ className, bare = false })` — `bare` drops the glass strip (inside the card).

- [ ] **Step 1:** Split and rename; `MapPanel` no longer renders the legend; the old `App`
      temporarily renders `<MapKey />` inside its results section and `MoonDetails` where
      `MoonPanel` was (place name testid moves to Task 4's pill; keep a temporary title).
- [ ] **Step 2:** `pnpm typecheck && pnpm exec eslint . && pnpm test` → green.

### Task 4: The map-first shell

**Files:**

- Rewrite: `src/app/App.tsx`, `src/app/App.module.css`
- Create: `src/app/TopBar.tsx` (+ `.module.css`): `PlacePill`, `TimePill`, verdict headline
  (desktop), `SettingsMenu`
- Create: `src/app/PillPanel.tsx` (+ `.module.css`): `PillPanel`, `Scrim`
- Create: `src/app/MoonCard.tsx` (+ `.module.css`)
- Modify: `src/app/SettingsMenu.tsx` (gear stays top right; closes an open pill panel when
  opened), `src/features/map2d/MapControls.module.css` (still under the gear)

**Interfaces:**

- Consumes: Tasks 1–3, `PlaceSearch`, `CoordinatesForm`, `DateTimePicker`, `Timeline`,
  `LocationDetails`, `TimeDetails`, `useIsTabletUp`, `useTimeZone`.
- Produces:
  - Pills: buttons with visible text and a visually hidden prefix, so their names are
    "Place: {place name or coordinates}" and "Time: {formatPillTime}"; `aria-expanded`,
    `aria-controls`; the place text keeps `data-testid="place-name"`.
  - `PillPanel({ panel: 'place' | 'time', label: string, children })` — `role="dialog"`,
    `aria-label` = `label` ("Place", "Time"), close `IconButton` "Close"; always mounted,
    `hidden` unless open; on open focuses its first field, on close returns focus to its pill;
    Esc closes; reports its cover: place → `top` on phones / `left` on desktop, time → `bottom`
    on phones / `left` on desktop.
  - `Scrim` — transparent, above the map, below the overlays, rendered only while a panel is
    open; a click closes the panel and nothing else.
  - `MoonCard()` — `section` "Moon": verdict (`bare`, phones only, when shown), `MoonGlance`,
    `MapKey`, "Show more"/"Show less" button (`aria-expanded`) toggling `detailsOpen` and
    `MoonDetails`; reports its cover (`left` desktop, `bottom` phone); hidden on phones while
    the time panel is open; `id="moon-card"` (skip link target).
  - Notices at the top centre under the pills, clear of the gear.

- [ ] **Step 1:** Build the shell per the design sketch; the map fills the viewport; the page
      never scrolls; the phone details sheet and the time sheet cap at 2/3 and 1/2 of the
      viewport height (`dvh`).
- [ ] **Step 2:** Map unavailable: the night background and the existing message, overlays
      unchanged.
- [ ] **Step 3:** `pnpm typecheck && pnpm exec eslint . && pnpm test` green; look at the app
      at 1440×900, 1180×820, 820×1180, 390×844 (Playwright screenshots) and fix layout.

### Task 5: Remove what the new shell replaced

**Files:**

- Delete: `src/app/PlaceTimePanel.*`, `src/app/PlaceTimeSheet.*`,
  `src/app/TimelinePlacement.*`, `src/app/useHostSlot.ts`, `src/app/useTimelineExpanded.ts`,
  `src/app/MoonBackdrop.*`, `src/assets/moon/`, `src/features/shared/Panel.tsx` (keep the
  `Panel.module.css` classes still composed elsewhere)
- Modify: `src/app/store.ts` (drop `panels`, `PANEL_IDS`, `PanelState`, `setPanelOpen`,
  `parsePanels`, `PANELS_KEY`, `timelineExpanded`, `setTimelineExpanded`, `mapInsetLeft`,
  `setMapInsetLeft`), `src/app/SettingsMenu.tsx` (Panels: only "Viewing verdict"; Effects:
  "Moonlight"), `src/features/settings/About.tsx` (no Moon image credit),
  `src/styles/global.css` (unused tokens)

- [ ] **Step 1:** Delete and simplify; `grep -rn` for each removed name returns nothing.
- [ ] **Step 2:** `pnpm typecheck && pnpm exec eslint . && pnpm test` green; `pnpm build` →
      initial JS no larger than before (photo assets gone).

### Task 6: End-to-end specs

**Files:**

- Modify: `e2e/support.ts` and every spec in `e2e/`

**Interfaces:**

- Produces (support): `openPill(page, 'Place' | 'Time'): Promise<Locator>` (clicks the pill,
  returns the visible dialog), `showMore(page)`, `markerOffsetFromCentre(page)` measured from the
  centre of the map area right of the Moon card and below the pills (desktop, no panel open).

- [ ] **Step 1:** Port every existing test to the pills, panels and card (same assertions where
      the behaviour is unchanged).
- [ ] **Step 2:** Add tests:
  - Landing: no panel open, card shows `moon-glance`; "Show more" opens details; after reload
    they are closed again.
  - Esc closes a panel and focus returns to its pill; opening the time pill closes the place
    panel.
  - A click on the scrim closes the place panel and the URL's `lat`/`lon` are unchanged.
  - Typed search text and a typed latitude survive closing/reopening and 1280 → 390 → 1280.
  - Phone 390×844, time panel open: the observer marker is on screen and above the sheet.
  - Phone 390×844, Greenwich default: no sideways scroll; the place pill's box ends before the
    time pill, and the time pill's before the gear.
  - Gear opened while the place panel is open: the place panel is hidden.
  - Map style request answered 500: the map-unavailable message shows, and the time pill and
    `moon-glance` still work.
- [ ] **Step 3:** `pnpm e2e` → all green, no console errors.

### Task 7: Screenshots, review, docs, commit

- [ ] **Step 1:** Update the scratchpad screenshot and contrast scripts for the new states
      (landing, place open, time open, Show more open, gear open) and run them:
      `docs/screenshots/refinement-3/`, contrast ≥ 4.5:1.
- [ ] **Step 2:** `/simplify`, then `/code-review`; fix what holds up, list what was skipped.
- [ ] **Step 3:** README demo section, `.ai/progress.md`; all checks green.
- [ ] **Step 4:** One commit on `ui-refinement` (identity and trailer as in CLAUDE.md /
      progress log), no push. The user checks on the iPad.
