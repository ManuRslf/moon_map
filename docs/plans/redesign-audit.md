# Glass redesign: web-design-guidelines audit (2026-12-09)

Rules: `web-design-guidelines` skill (pinned upstream commit 434b7f9). Files: everything under
`src/app/`, `src/features/` and `src/styles/` touched by the redesign, plus `index.html`.

## Fixed during the audit

- Fixed phone bar could cover the focused element → `scroll-padding-bottom` (global.css).
- Segmented controls had no hover state → added (controls.module.css).
- No `preconnect` to the tile host → added for tiles.openfreemap.org (index.html).
- Coordinates form showed its error but left focus on the button → focuses the first invalid field.
- Numbers could wrap away from their units → no-break space in distances and elevations.

## Passes

Icon-only buttons have `aria-label`, and their SVGs are `aria-hidden`. Every input has a label.
Buttons are real `<button>`s. The decorative image has `alt=""` and is hidden from assistive
technology. Async messages use `aria-live`.

Structure: the h1 is visually hidden, the cards and Settings are h2, and settings groups are h3
or legends. A skip link leads to the results. Focus is shown with `:focus-visible` everywhere.

Behaviour:

- `prefers-reduced-motion` is honoured. Transitions list their properties and animate only
  transform and opacity.
- `…` is used for placeholders and loading text.
- Numbers use tabular figures, and headings use `text-wrap: balance`.
- Long place names wrap or truncate.
- Images carry `width`/`height`.
- No layout reads happen in render (only in ResizeObserver and map callbacks).
- Touch: `touch-action: manipulation`; overscroll is contained in the sheet; safe-area insets
  are respected.

Theme: `color-scheme: dark`, and `theme-color` matches the page. Dates use `Intl.DateTimeFormat`.
None of the anti-patterns appear.

Contrast: every active text measures ≥ 4.5:1 against the brightest backdrop pixel behind it. This
was measured on real screenshots: 975 text boxes, 3 sizes, settings open, collapsed and
scrolled, Paris and Tromsø. The lowest is 5.6:1.

## Remaining, with reasons

src/features/shared/Card.tsx:46 - headings and buttons in sentence case, not Title Case:
deliberate. It matches all existing copy and the frontend-design guidance (approved 2026-12-09).

src/app/SettingsPanel.tsx:21 - panel open/collapsed is not in the URL: deliberate (approved). The
URL is for shareable place and time.

src/app/store.ts:19 - units live in localStorage, not the URL: deliberate (approved). They are a
personal preference.

src/main.tsx:3 - no `<link rel="preload">` for the font. Vite hashes the file name, so a preload
needs a build plugin. Fontsource uses `font-display: swap`, so text renders at once in the
fallback font.

src/app/App.tsx:56 - crossing the 768 px breakpoint remounts the settings (panel ↔ sheet). Typed
search text and results are lost when that happens. It is rare (rotation or resize); place and
time live in the store and are kept.

src/features/shared/format.ts:27 - angles are formatted with `toFixed`, not `Intl.NumberFormat`.
The UI is English-only (en-GB); dates and large numbers already use `Intl`.

src/features/settings/ViewOptions.tsx:24 - the disabled 3D, Buildings and Clouds controls are
below 4.5:1 (opacity 0.55). WCAG exempts inactive controls; each has a visible reason.

(map canvas) - street labels drawn by the OpenFreeMap dark style are inside the WebGL canvas and
were not measured.

(not done) - `translate="no"` on brand names: low impact for an English-only UI.
