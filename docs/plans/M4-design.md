# M4 design: weather, clouds on the map, a clearer verdict

Status: **approved in chat** on 2026-12-19 ("ok nice") with the adjustments in "The user's words".
Choices marked _(my call)_ are Claude's. Plan: [M4-plan.md](M4-plan.md).

## Intent

Answer "will I actually see the Moon?" at a glance. Today the app says "Great night" under a fully
overcast sky. M4 adds the clouds to the verdict, to the timeline and to the map, and always says
how sure the forecast is.

## The user's words

- "i want the cloud to render on the map if possible"; "intuitive that it is the cloud".
- "for laptop, put the verdict well centered on the screen".
- "easy to read": "a green arrow pointing up when the moon and visibility is nice, a red downward
  when the moon is very bad with cloud, and something in between when it is not accurate".
- "on the right buttons, there is a button, focus on moon … when i click it, i can move the moon
  with the mouse or finger".
- "in the meantime, please use better icons": done on this branch (bold lines for actions, solid
  shapes for things; the duotone style put a tile behind plus, minus, cross and check).

## Data

Open-Meteo (free for non-commercial use, CC BY 4.0), one model family: **ECMWF**.

| What                                 | Request                                            | Quota cost  |
| ------------------------------------ | -------------------------------------------------- | ----------- |
| Chance of clear sky, cloud range     | ensemble `ecmwf_ifs025`, 51 runs, 16 days asked    | 5.8         |
| Low/mid/high cloud, rain, visibility | forecast `ecmwf_ifs` (9 km), 16 days asked         | 1           |
| Clouds on the map                    | `ecmwf_ifs025_ensemble_mean`, many points, 16 days | 1 a point   |
| Run time                             | each model's `static/meta.json`                    | not counted |

Measured 2026-12-19: about 15 days hold data (363 of 384 hours; 373 for `ecmwf_ifs`). The quota is
600 calls a minute (response header) and 10,000 a day (Open-Meteo's terms). Beyond the last hour
with data, and before today 00:00 UTC: "No forecast available".

## What the user sees

**Verdict.** An arrow, a bold headline, a smaller second line. Clear sky = cloud cover under 30%.

| Arrow           | When                                                                | Example                            |
| --------------- | ------------------------------------------------------------------- | ---------------------------------- |
| Up, green       | Moon good or great, outside daylight, chance of clear sky ≥ 60%     | Great night to see the Moon        |
| Sideways, amber | Moon good or great, and: chance 30–60%, or daylight, or no forecast | Good night, if the clouds hold off |
| Down, red       | Moon low, thin or down; or chance < 30%                             | Poor time: clouds are likely       |

- Shape and words carry the meaning too, never colour alone.
- Daylight is amber _(my call)_: the Moon is up but pale, "if the clouds hold off" or "if the sky is
  clear" when that is in doubt.
- Second line: "63° up in the south, 85% lit · 72% chance of clear sky", or "clouds not known yet".
- Next good date: the first great, else good, time with a chance ≥ 60%. If the forecast holds none,
  the first one after it ends, marked "clouds not known yet".
- From 1280 px wide the headline is centred on the screen. Narrower, it takes the room the pills
  leave; on phones it still heads the Moon card.

**Clouds on the map.** Puffy, broken shapes like a satellite photo, where the covered share of an
area equals the forecast cloud cover: 70% forecast, 70% covered. Under place names, the Moon's lines
and the summits; over roads. They follow the time slider. They show the average of the 51 runs.

- The shapes are drawn, not forecast: the model says how much cloud, not where each cloud is. The
  key's tooltip says so _(my call)_. Zoomed in on a city they get larger, softer and fainter.
- Dark, as clouds look at night, with volume: lit from the upper left, shaded on the other side
  (the user found the first version too bright and too flat). The shade still shows on the map, so
  that a cloudy sky never reads as half clear.
- Settings › Layers › Clouds: on by default, remembered.

**Moon card.** One key line: a cloud swatch and "Clouds 81% (39–100%)", the middle value and the
range holding 8 runs in 10. "Show more" adds low/mid/high cloud, rain, visibility, model, run time.

**Timeline.** A cloud band behind the altitude curve: the 8-in-10 range, with the middle value as a
line. Nothing is drawn where there is no forecast.

**Move the Moon.** A Moon button under "Use my location". Pressed, it brings the place and the Moon
into view, the Moon grows, and a hint reads "Drag the Moon to change the time". Dragging it around
the place changes the time so the Moon lies in that direction _(my call: the Moon's place on the map
is its direction, so moving it can only mean moving time)_. Going all the way round moves on by
about a day. In the tropics the Moon can skip half the sky: over that half time waits, and the Moon
stays where it is, until the pointer is back in a direction the Moon takes. The time shows beside it. Arrow keys step 10 minutes. Escape or the button ends it.

## Approaches for the map

1. **A grid of forecast points, drawn by us** (picked): no new dependency, same data as the verdict.
2. Open-Meteo's map layer: sharper, but GPL-2.0, over 4 MB, "not yet fully production-ready".
3. Satellite images: past only, no forecast.

Points sit on a fixed world grid, so panning asks only for new ones, and zooming in reuses the
coarser grid's. At most 80 points a view, each kept 3 hours.

## Failure and limits

- Weather fails: everything else works; the verdict is amber at best and says the clouds aren't
  known. The map keeps the clouds it has, else a short notice.
- Quota reached (429): no weather request, for the map or the place, until the time the server
  gives (10 to 60 s from now, whatever this device's clock says), then one retry.
- The model has 25 km cells: regional cloud, not valley fog.

## Non-goals

Rain or wind maps, past weather, cloud movement between hours, clouds in the 3D view (M5),
filtering summit alignments by clouds (M6).
