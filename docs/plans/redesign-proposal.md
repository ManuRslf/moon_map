# UI redesign: glass interface (proposal, awaiting approval)

Brief: `instructions.md` (2026-12-09). Skills loaded: `frontend-design`, `web-design-guidelines`,
`vercel-react-best-practices`; none are missing. No code has been written yet.

## Subject, audience, job

- **Who it's for:** people about to look at or photograph the Moon from a specific place and
  time: night-sky watchers, landscape and astro photographers, the curious.
- **Primary job:** answer at a glance "where in my sky is the Moon, and can I see it?"
  - Everything else (phase, rise/set, distance, weather) supports that answer.

## Direction: "a window above the lunar limb"

- **Background:** the Moon photo, cropped so the disk is wider than the screen with its centre
  below the bottom edge.
  - Its bright curved limb arcs behind the card row like a horizon.
  - The map floats above it in black space.
  - The cards sit on the lunar surface; the map is the sky window.
- **The one bold element:** the photo. Everything in front of it is quiet, instrument-like
  glass.
- **The one expressive piece of type:** the altitude/azimuth readout, at 40 px.

**Principles**

1. Colour only encodes meaning, and the map and cards share it:
   - moonlight is the Moon now;
   - earthshine blue is moonrise;
   - dusk rose is moonset;
   - amber means attention.
     No decorative accents or gradients.
2. Size encodes importance; the cards are not a uniform kit:
   - The position card is double height and carries a small sky dial.
   - Rise, transit and set read left to right, in time order.
   - Weather and the timeline stack as one "forecast" column.
3. Units, time zone and uncertainty sit next to every number, never in a tooltip.
4. Glass only on the large surfaces: the settings panel and sheet, and the cards. Small things
   (legend, map controls, mobile summary bar) are solid.

## Layout

### Desktop ≥ 1024 px: settings open (1440 × 900)

```
┌─────────────────────────── viewport: Moon photo + dark overlay ───────────────────────────┐
│ ╭──────────────────────────── map: 60dvh, 16 px gutter, radius 20 ──────────────────────╮ │
│ │ ╭─ Settings (glass, 340 px) ─╮                                              ┌───┐    │ │
│ │ │ Moon Map                «  │          Moonset 08:26                       │ + │    │ │
│ │ │ Place                      │              ╲                               │ − │    │ │
│ │ │ [Search a place…    ][Find]│               ╲      ◐ Moon 123° SE          ├───┤    │ │
│ │ │ 48.8566° N, 2.3522° E, 35 m│                ●──────────────               │ ◎ │    │ │
│ │ │ ▸ Enter coordinates        │                                              └───┘    │ │
│ │ │ Date and time              │   map padding-left = panel right edge, so the         │ │
│ │ │ [2026-12-09] [21:40] [Now] │   observer pin centres in the visible part            │ │
│ │ │ Europe/Paris (CET, UTC+1)  │                                                        │ │
│ │ │ View        ( 2D | 3D )    │                                                        │ │
│ │ │ Layers  ☐ Buildings ☐ Clouds  ┌ legend (solid) ───────┐                            │ │
│ │ │ Refraction           [◯ ]  │  │ ━ Moon now, 123° SE   │                            │ │
│ │ │ Units       ( km | mi )    │  │ ━ Moonrise 15:56      │                            │ │
│ │ │ Moon photo: NASA SVS       │  │ ━ Moonset 08:26       │            © OpenFreeMap…  │ │
│ │ ╰────────────────────────────╯  │ ┅ below the horizon   │                            │ │
│ ╰─────────────────────────────────┴───────────────────────┴────────────────────────────╯ │
│ ╭ Position (glass) ──────────╮╭ Phase ─────────╮╭ Distance ─────╮╭ Weather ────────────╮ │
│ │ Paris, Wed 9 Dec, 21:40 CET││ ◐ Waxing       ││ 384 412 km    ││ Clear sky 35 %       │ │
│ │                    ╭─────╮ ││   gibbous      ││ 0.52° across  ││ Cloud cover 60–85 %  │ │
│ │ Altitude   Azimuth │ sky │ ││ 78 % lit       ││               ││ ICON-EPS, run 06 UTC │ │
│ │ 32.4°      123.0° SE dial│ │╰────────────────╯╰───────────────╯╰──────────────────────╯ │
│ │ Above the horizon  ╰─────╯ │╭ Rise, transit, set (CET) ───────╮╭ Timeline ───────────╮ │
│ │ RA 2h 31m, Dec +12.4°      ││ Moonrise    Transit    Moonset  ││ altitude ╱╲ clouds ▓ │ │
│ │ From 35 m, no refraction   ││ 15:56 ↑ 62° 22:41 ⊤ 41° 08:26 ↓ ││ ───────●──────────── │ │
│ ╰────────────────────────────╯╰─────────────────────────────────╯╰──────────────────────╯ │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

**Card grid**

- Columns `1.4fr 1fr 1fr 1.6fr`, 2 rows, 16 px gaps.
- The card area is _at least_ 40dvh. If a card needs more room (1024 × 768), the page scrolls;
  text is never clipped.
- The credits footer follows the cards.

**Sky dial**

- A small horizon chart: zenith at the centre, the horizon as the rim, north up and east right,
  like the map.
- The Moon is a dot inside the rim, or on a dashed outer ring when it is below the horizon.
  Rise and set azimuths are ticks on the rim in blue and rose.
- It presents existing data only, and M3's sky path will draw into it.

### Desktop: settings collapsed

```
│ ╭ map ──────────────────────────────────────────────────╮
│ │ ╭────╮                                          ┌───┐  │
│ │ │ »  │ Show settings                            │ + │  │
│ │ │ ⌕  │ Place          each icon opens the       │ − │  │
│ │ │ ◷  │ Date and time  panel at that section     └───┘  │
│ │ │ ◫  │ View           (aria-labels; 44 px)             │
│ │ │ ≋  │ Layers                                          │
│ │ ╰────╯  rail: 56 px; map padding-left shrinks to it    │
```

- The panel stays mounted when collapsed: React `<Activity mode="hidden">` keeps the search text.
- Focus moves to the toggle that replaced the control the user pressed.

### Tablet 768–1023 px (my proposal)

```
┌──────────── 768–1023 ────────────┐
│ ╭ map 60dvh ───────────────────╮ │   rail by default; the 320 px panel opens over the map
│ │ ╭──╮                   [+]   │ │   (same component as desktop; Esc or « closes it)
│ │ │» │        ●──◐       [−]   │ │
│ │ ╰──╯  legend                 │ │
│ ╰──────────────────────────────╯ │
│ [Position ][Phase             ] │   cards in 2 columns
│ [  (2 rows)][Distance         ] │
│ [Rise, transit, set (2 cols)  ] │
│ [Weather   ][Timeline         ] │
└──────────────────────────────────┘
```

### Mobile < 768 px (390 × 844)

```
┌──────────── 390 ─────────────┐      ┌──────────── 390 ─────────────┐
│╭ map 60dvh, 8 px gutter ────╮│      │ map + cards (inert, dimmed)  │
││                      [+][−]││      │╭─────────────────────────────╮│
││         ◐   ●──             ││      ││ ━━━            Settings [✕] ││ ← <dialog> bottom sheet
││ legend (compact)            ││      ││ Place                       ││   max 85dvh, scrolls inside,
│╰────────────────────────────╯│      ││ [Search a place…    ][Find] ││   overscroll contained,
│╭ Position ─────────────────╮ │      ││ Date and time               ││   safe-area padding,
││ 32.4°   123.0° SE   (dial)│ │      ││ [2026-12-09] [21:40] [Now]  ││   Esc / ✕ / backdrop closes
││ Above the horizon         │ │      ││ View, Layers, Refraction,   ││
│╰───────────────────────────╯ │      ││ Units, credits              ││
│╭ Phase ────────────────────╮ │      │╰─────────────────────────────╯│
│  … one column, page scrolls  │      └──────────────────────────────┘
│┌────────────────────────────┐│
││ Paris, 21:40 CET  Settings ▴││ ← fixed summary bar (solid, 56 px): place and time stay visible
│└────────────────────────────┘│   while scrolling; tapping it opens the sheet
└──────────────────────────────┘
```

- The bar is solid, not glass: content scrolls under it, so a blur there would be recomputed
  every scroll frame.

## Design tokens

```css
/* colour (named) */
--night: #0f1423; /* glass base, page fallback */
--moonlight: #ece6d3; /* primary text; the Moon line on the map (already in M2) */
--regolith: #b4bacb; /* secondary text, labels, units (lighter than today's #9aa3bf) */
--earthshine: #8fb8de; /* moonrise, links */
--earthshine-strong: #b3d0ea; /* focus ring */
--dusk: #e0a5b4; /* moonset */
--amber: #e2c06b; /* notices, errors */

/* glass: one GlassPanel component, variants "card" and "overlay" */
--glass-fill: rgb(15 20 35 / 0.55); /* cards, over the darkened photo */
--glass-fill-overlay: rgb(15 20 35 / 0.6); /* settings panel and sheet, over the live map */
--glass-fill-solid: #171d30; /* @supports fallback + prefers-reduced-transparency */
--glass-blur: blur(20px) saturate(140%); /* with -webkit-backdrop-filter */
--glass-border: 1px solid rgb(255 255 255 / 0.14);
--glass-shadow: 0 8px 32px rgb(0 0 0 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.06);
--photo-overlay: rgb(5 7 13 / 0.5);

/* radii by hierarchy */
--radius-surface: 20px; /* map, settings panel, sheet */
--radius-card: 16px;
--radius-control: 10px; /* inputs, buttons, segmented controls */
--radius-pill: 999px; /* map labels */

/* spacing: 8 px grid (4 px only for icon–text gaps) */
--space-half: 4px;
--space-1: 8px;
--space-2: 16px;
--space-3: 24px;
--space-4: 32px;
--space-6: 48px;
--gutter: 16px; /* 8px below 768 px, never less than env(safe-area-inset-*) */
--panel-width: 340px; /* 320px on tablet */
--rail-width: 56px;
--target: 44px; /* minimum hit area */
```

**Type:** Inter Variable only (`@fontsource-variable/inter`, latin subset, `font-display: swap`).
`font-variant-numeric: tabular-nums` is set on `:root`, so every number uses it. Sentence case,
no all-caps labels.

| Size  | Weight    | Line height | Use                                                     |
| ----- | --------- | ----------- | ------------------------------------------------------- |
| 12 px | 400       | 1.5         | Credits, attribution, footnotes                         |
| 14 px | 500       | 1.45        | Labels (`dt`), units, secondary lines, legend           |
| 16 px | 400 / 600 | 1.5         | Body, inputs, buttons; card and panel headings at 600   |
| 20 px | 500       | 1.3         | Secondary values (event times, phase name)              |
| 28 px | 400       | 1.2         | Card primary values (illumination %, distance)          |
| 40 px | 300       | 1.1         | Altitude / azimuth readout only, letter-spacing −0.02em |

**Motion:** nothing ambient.

- The desktop panel collapses and expands instantly, and the map eases its padding over 200 ms.
- The mobile sheet slides up in 200 ms (`transform` only). It is a one-off user-triggered
  transition, not a per-frame animation.
- Under `prefers-reduced-motion`, both are instant.

## Readability (≥ 4.5:1 on the worst backdrop)

The worst case is computed, not assumed:

- The photo's brightest pixel (grey ≈ 255) under the 50 % overlay becomes ≈ 130.
- Under a 0.55 fill, the brightest backdrop each text colour tolerates at 4.5:1 is:

  | Text colour | Brightest backdrop grey |
  | ----------- | ----------------------- |
  | Moonlight   | 205                     |
  | Regolith    | 142                     |
  | Earthshine  | 131 (tightest)          |
  | Dusk        | 133                     |
  | Amber       | 156                     |

- Blur lowers the peaks further.
- The settings panel (0.6 fill) sits over OpenFreeMap's dark tiles; the limits are higher
  there (regolith 157, earthshine 145).

**Verification:** a Playwright script, run on real screenshots at all 3 sizes:

1. Screenshot each text box once normally and once with its text made transparent.
2. Take the brightest backdrop pixel in that box.
3. Compute the WCAG ratio and fail below 4.5.

If a box fails, I raise that surface's fill opacity and report it. I don't adjust the threshold.

**Later:** M5's 3D view (bright sky and imagery) will likely need a stronger overlay fill; I'll
decide then.

## Performance

- **Blurred surfaces:** at most two depths are on screen: the settings panel (over the map) and
  the cards (over the photo). The mobile sheet replaces the panel. Glass is never stacked on glass.
- **Cards:** their backdrop is the static photo, so map panning does not dirty their region.
- **Settings panel:** this is the one blur over a per-frame-changing WebGL canvas. Levers if
  panning drops below ~55 fps:
  - reduce the blur to 12 px;
  - raise the fill opacity.
- **Measuring fps:** headless Chromium uses software GL, so its fps numbers aren't
  representative. I'll add a headless frame-time smoke check, but the real check is yours:
  pan on a laptop with DevTools' FPS meter.
- **Photo:**
  - `<picture>` with AVIF and WebP, a 960/1440/1920/2560 w `srcset`, and an art-directed
    portrait crop for phones;
  - `width`/`height` attributes, `decoding="async"`, `alt=""` (decorative);
  - the placeholder is a ~1 KB 32 px version inlined in CSS, blurred once (static) and replaced
    when the full image loads;
  - ≤ 300 KB at 1920 px.
- **React:**
  - the map stays lazy;
  - cards subscribe to narrow store slices (`rerender-derived-state`);
  - one `matchMedia` subscription via `useSyncExternalStore` decides panel vs sheet
    (`client-event-listeners`);
  - static SVG icons are hoisted (`rendering-hoist-jsx`);
  - `<Activity>` keeps the collapsed panel's state (`rendering-activity`).
- **Map inset:** the shell's panel reports its right edge through a `ResizeObserver` into the
  store (`mapInsetLeft`). map2d applies it as MapLibre camera padding, and places the direction
  labels inside the visible (unpadded) part. No layout reads in render.

## Accessibility and states

- **Structure:**
  - The desktop panel is `<aside aria-label="Settings">`; the toggle has `aria-expanded` and
    `aria-controls`.
  - The mobile sheet is a `<dialog>` with `showModal()`: focus trap, Esc, inert background.
  - Tab order: skip link → settings → map → cards.
- **Controls:**
  - Every control has a `<label>`.
  - The 2D/3D and units controls are native radio groups; refraction stays a `role="switch"`
    checkbox.
  - Icon-only buttons get `aria-label`, and their SVGs `aria-hidden`.
- **Focus:** a 2 px earthshine-strong ring with 2 px offset, on glass and on the map.
- **Data card states:**
  - Computed cards (position, phase, rise/transit/set, distance) can't load or be empty. Each has
    its own error boundary: "Couldn't compute this. Change the date or place."
  - Rise/transit/set keeps its all-day and no-transit messages.
  - Weather states:
    - loading: "Loading forecast…" (skeleton);
    - empty: "No forecast beyond 16 days";
    - error: "Forecast unavailable. Open-Meteo didn't respond." plus a "Try again" button;
    - every value shows the model name, run time and the probability or spread.
- **Credits:**
  - The NASA image credit goes in the settings footer.
  - Data credits sit where their data appears: map attribution on the map, Photon under the
    search box, Open-Meteo next to the elevation and weather.
  - A full credits footer follows the cards.

## Review against the brief (frontend-design second pass)

Inter, glass and a dark palette are fixed by the brief. Within that, the generic result would be
a "glassmorphism dashboard":

- a navy gradient with blurred colour blobs;
- six identical rounded cards, each with a big number, a small label and a gradient accent;
- one cyan accent;
- uppercase eyebrow labels.

| Generic default                         | What I changed, and why                                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Gradient wash or colour blobs           | A real lunar limb composition; the photo is the identity, and there are no decorative gradients.                   |
| Identical cards, one radius             | Card size follows importance (double-height position card); radii follow hierarchy (20 / 16 / 10).                 |
| Big number in every card                | The 40 px treatment is used once, for the primary answer; the other cards use 28 / 20 px.                          |
| Single brand accent                     | No brand accent: colours are the semantic map colours from M2 (Moon, rise, set) plus amber for attention.          |
| Eyebrow labels, `A · B` meta, monospace | Sentence-case 14 px labels; Inter tabular figures for data; meta written as prose ("Paris, Wed 9 Dec, 21:40 CET"). |
| A decorative icon in each card          | Icons only on the collapsed rail, where they are the controls. The sky dial is data, not ornament.                 |

## Open questions

Reply "ok" to take every recommendation.

1. **Moon image.**
   - **Recommended:** a frame of NASA SVS "Moon Phase and Libration, 2026" (svs.gsfc.nasa.gov/5587).
     - It is a full-disk render from LRO data, 5760 × 3240, with "plain" frames (no overlays).
     - Credits: NASA's Scientific Visualization Studio; visualizer Ernie Wright; scientist Noah Petro.
     - I'd take a waxing-gibbous frame, whose terminator gives the craters relief, and crop it
       as the rising limb.
     - The SVS page shows no explicit licence line; it links NASA's reproduction guidelines. I'll
       read those and record the result in `ASSETS.md` before using it, and stop and tell you if
       it isn't clearly reusable.
   - Alternatives:
     - the CGI Moon Kit (svs/4720, public domain). It only has flat texture maps, so I would have
       to render the disk myself.
     - an Apollo or LRO photograph.
2. **Features that don't exist yet:** 2D/3D (M5), buildings (M5), clouds and weather (M4), the
   timeline slider (M3), units, apparent size.
   - **Recommended:** placeholders. Unbuilt controls are disabled and give a reason ("Comes with
     the 3D view"); the weather and timeline cards show their real empty state ("Weather isn't
     connected yet"). The screenshots then show the final layout, and each milestone fills in a
     slot.
   - Alternatives:
     - hide them until built;
     - pull M3's timeline into this task.
3. **Apparent size needs one small pure function** (topocentric angular diameter from distance).
   It belongs in `src/core`, which the brief puts off-limits.
   - **Recommended:** allow that one test-first addition as an exception.
   - Alternative: show distance only until M6.
4. **What should "Units" switch?**
   - **Recommended:** metric/imperial for distance and elevation (km ↔ mi, m ↔ ft). Angles stay
     in degrees and times in the place's local time.
   - Kept in the store and localStorage, not the shareable URL.
5. **Map controls.**
   - Zoom +/− yes.
   - Compass: the map is locked north-up since M2, so a compass button would do nothing.
     **Recommended:** a static "N" indicator instead.
   - Locate (browser geolocation; permission asked only on click; the position stays in the
     browser): add it? **Recommended:** yes.
6. **"2–3 blurred layers":** I read this as depths (panel over the map; cards over the photo),
   which is 7 blurred elements on desktop (6 of them over a static photo).
   - If you meant elements, the alternative is one glass tray holding six compartments.
7. **`prefers-reduced-motion` → "no blur or position animations":** I read this as "don't
   animate blur or position". The glass itself stays; transparency is governed by
   `prefers-reduced-transparency`. Correct?
8. **Heading case:** web-design-guidelines asks for Title Case.
   - **Recommended:** keep sentence case. It matches all existing copy and the frontend-design
     guidance; the audit will list it as a deliberate deviation.
9. **The original brief was replaced in `instructions.md`,** and CLAUDE.md calls that file
   "Original brief".
   - **Recommended:** restore the original to `docs/brief.md` from commit 241a3cf and update the
     pointer.
10. **Panel open/collapsed is not URL state** (the guidelines suggest it). **Recommended:** keep
    the URL for shareable place and time only.
11. **Still open from M2:** add `@types/geojson` (dev) to replace the hand-written GeoJSON type?

## Plan once approved (one commit)

1. **Tokens:** global CSS (Inter, scale, spacing, glass tokens, fallbacks) and the `GlassPanel`
   component with its `@supports` and `prefers-reduced-transparency` fallbacks.
2. **Background:**
   - read the licence;
   - crop and encode with ImageMagick 7.1.2 (AVIF + WebP are available locally, nothing to
     install);
   - placeholder, `ASSETS.md`, in-app credit.
3. **Shell layout:** map region plus card grid; desktop, tablet and mobile breakpoints; safe areas.
4. **Settings:**
   - desktop panel, rail and `<Activity>`;
   - mobile `<dialog>` sheet and summary bar;
   - sections: place, coordinates, date and time, view, layers, refraction, units.
5. **Map:**
   - inset → camera padding;
   - controls;
   - on-map legend next to the panel;
   - labels placed in the visible area;
   - restyled markers.
6. **Cards:**
   - split `MoonResults` into Position (with the sky dial), Phase, Rise/transit/set and Distance;
   - Weather and Timeline in their empty states;
   - an error boundary per card.
7. **e2e:** update the existing flows; add panel collapse/keyboard and sheet open/close specs;
   zero console errors.
8. **Checks:** the contrast script, and screenshots at 1440 × 900, 1024 × 768 and 390 × 844, each
   with settings open and collapsed, saved to `docs/screenshots/redesign/`.
9. **Performance:** frame-time smoke check; bundle size (font + image) recorded.
10. **Finish:**
    - web-design-guidelines audit;
    - `/simplify`, `/code-review`;
    - README, `.ai/progress.md`;
    - one commit.
