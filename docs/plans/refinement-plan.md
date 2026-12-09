# UI refinement pass: implementation plan

> Execution: native, in the main session, on the branch `ui-refinement`. Design:
> [refinement-design.md](refinement-design.md) (not yet reviewed by the user).

**Goal.** The interface in `instructions.md`: compact glass settings holding the timeline, three
panels plus a viewing verdict, tooltips instead of explanations, moonlight on the glass.

**New dependencies.** None.

## Tasks

1. **Core `sunAltitude`** (TDD): `src/core/astro/sun.ts`,
   `sunAltitude(observer: Observer, instant: Date): number` (geometric, degrees). Tests against
   almanac values (design, Testing).
2. **Verdict logic** (tests first): `src/features/verdict/verdict.ts`
   - `skyOf(sunAltitudeDeg): 'day' | 'twilight' | 'night'`;
   - `viewingQuality({ moonAltitudeDeg, illuminatedFraction, sunAltitudeDeg })` →
     `{ quality: 'great' | 'good' | 'poor', reason }`;
   - `nextGoodTime(observer, from, refraction): Date | null` with the reuse cache.
3. **Moonlight strength** (tests first): `src/features/shared/moonGlow.ts`,
   `moonGlowStrength(altitudeDeg, illuminatedFraction): number`.
4. **Tooltips:** `Tip`, `Term`, `terms.ts`, styles.
5. **Glass buttons:** `controls.module.css` and the map controls; compact labels everywhere.
6. **Store:** `panels` (persisted) and `timelineExpanded`; storage helper shared with the units.
7. **Panels:** `Panel` (replaces `Card`), `VerdictPanel`, `MoonPanel` (merges the four Moon
   cards), `LocationPanel`, `TimePanel`; remove `WeatherCard` (its "not connected" message goes
   to the verdict's caveat line).
8. **Settings:** search icon button, Manual location drawer, compact date/time, the timeline
   section with Expand, panel switches, Display and About drawers; the footer goes.
9. **Timeline:** rendered once into a node that the settings or the expanded panel hosts;
   compact toolbar; rise/set markers; moonlight now-line.
10. **Moonlight:** shell variables and the glass edge and wash.
11. **Layout:** the new panel grid at each width.
12. **e2e:** update the specs; add the new checks. Screenshots, contrast, `/simplify`,
    `/code-review`, README, progress log, one commit on the branch.

## Notes after building

All twelve tasks are done. The cleanup and review moved task 2's rules and search to
`src/core/astro/viewing.ts`, leaving `features/verdict/verdict.ts` with only the reuse while
scrubbing. The design doc lists this change and the others ("Changes made while building").
