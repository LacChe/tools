# Shimmering Void · 流光虚空

Theme id: `attentive-dark` (kept, so a saved choice still works) · Status: built

## The story

The thing past the last mapped place has drifted into view: a vast spiral of dust under a black sun. It has no face
and no words. It only breathes. The light is stark and bleak: pure black, hard white, no warmth.

## Rules

1. The world is black and silver. App data, danger, success and icons keep their established colors, tuned only as needed for contrast; buttons and selected items keep their solid style; cycle days use star colors (red for bleeding, then orange, yellow, white, blue-white). Hub icons are silver.
2. The instruments stay honest: text, numbers, charts and controls never move or change brightness.
3. Nothing flashes. Reduce motion holds everything still.

## Type

Thin, geometric and wide-spaced: Futura where the device has it, else Jost. Titles light, headings regular. Body text
and figures stay the system's.

## What moves

| Where | What happens |
| --- | --- |
| Spiral | 4000 dots, core bottom right. Shimmering bands flow outward; the glow swells and fades every 7 s |
| Save | The dots stretch away from the core and shake, settled within 2 s |
| Loading | Only the flow speeds up |
| Cards and rows | A flat silver hairline, strongly brighter near a point opposite the spiral core (upper left of centre); scrolling moves boxes past it |
| Header | A glint crosses the hairline once per 7 s |
| Dividers | A gap creeps along the line |
| Hub icons | Distinct steel-to-silver shades, with a strong highlight from the same point as the card edges |
| Hub entry | Each time the hub is shown, the tile shimmer crosses all tiles together, as one band, left to right |
| Hub icons | One at a time, at random intervals, a shimmer passes |

Empty lists and sign-in are still. SFDX reference pages have no spiral.

## Words

It has no words. Only `end` changes: "End of record." / "记录到此为止。"

## Examples

The ids the tests use. Drafted from the existing tests; **not yet confirmed by the owner**.

| Id | Expected |
| --- | --- |
| AD6 | Only the end-of-list line is reworded |
| AD7 | The art reads nothing recorded: the only text it looks at is whether a loading line shows |
| AD9 | A save draws no arc |
| AD11 | The glow swells and fades once per 7 s |
| AD13 | A save stretches and shakes the dots, settled within 2 s |
| AD13 | The stretch fades to nothing, so the spiral returns to rest without a jump |
| AD16 | Loading only speeds up the flow |
| AD16 | The edges of every kind of box are lit from one point in the view, so it changes while scrolling |
| AD16 | One hub icon shimmers at a time, at random intervals, never twice running |
| AD17 | Every hub icon is silver, lit from the same point as the box edges |
| AD18 | Each showing of the hub, one band crosses all tiles together, and not with reduced motion |
| AD19 | App data colors match default, except the cycle day colors |
| AD20 | Cycle days run through star colors: red, orange, yellow, white, blue-white |
| AD21 | Buttons and selected items keep their original solid style |
| AD22 | An expense row keeps its category color on the right edge |
| AD23 | Charts keep their shape: star details exist only for this theme |
