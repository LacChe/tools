# The Attentive Dark · 凝渊

Theme id: `attentive-dark` · Status: built

## The story

You keep a small station of instruments far past the last mapped thing. You use them for ordinary matters: what you spent, what you ate, what you lifted, which day it is. Outside there is no nebula and no planet. There is only dark.

The dark is occupied. Something there is too large to have an edge and too old to be in a hurry. It did not come for you. It was already here, and at some point part of it turned your way.

It does not speak, write or signal. It has no face. You know it only by what happens to the light.

## What it is like

- **Vast.** It only ever half fits. You see a consequence of it, never its outline.
- **Curious, not hungry.** A small creature doing the same small things again and again is new to it.
- **Patient.** Nothing it does is sudden. It has no urgency and creates none.
- **Imperfect at seeming still.** It tries not to disturb you, and sometimes fails.
- **Without opinions.** It does not understand money, food or bodies. It cannot approve or disapprove.

## Five laws (when in doubt, obey these)

1. **It is never shown.** No eyes, tentacles, faces, mouths, silhouettes or runes.
2. **It is in one place.** Off screen, below and to the left. Every rim light points there, in every app. The one exception
   is the notice, when the sky pulses out from a point near the middle.
3. **Warm is yours, cold is its.** Your data, buttons and marks are warm. The only cold light is what it casts.
4. **Stillness is the default.** A behavior is frightening because it is rare.
5. **The instruments stay honest.** Nothing distorts, hides or moves text, numbers, charts or controls.

## Material and light

| Thing | Feel | Starting value |
| --- | --- | --- |
| The void | Flat, nearly black, no gradient clouds | `#050508` |
| Instrument surfaces | Barely lifted from the void, matte | `#0c0c13` |
| Text | Pale, like paper under a weak lamp | `#d9d5cc` |
| Quiet text | Dust | `#948fa3` |
| Control edges | Visible and plain | `#6b667f` |
| Your accent | A small warm lamp | `#d9a96a` |
| Its light | A cold violet, only ever thin | `#8f86d9` |

These are starting points for the tuning stage. Run the theme check on the final values.

## Shape, type and spacing

- Small radii and hairline rules: instruments built by a person, plain against something that has no straight lines.
- No drop shadows. Depth comes from the rim light on the side facing it.
- A quiet system serif for titles, plain readable text elsewhere. Chinese uses the phone's fonts. No alien or distressed lettering.
- Generous space around headings and empty lists. The emptiness is part of the cast.

## How it behaves

| Behavior | What happens | How often |
| --- | --- | --- |
| Rest | A few uneven stars, motionless | Almost always |
| Blink | Two neighboring stars go out together over 400 ms, stay dark 600 ms, return | Once per 40–90 s, random |
| Drift near | The cold rim on cards brightens very slightly over 8 s, then fades | Once per few minutes |
| Lingering | After a minute on one page, one more star appears toward its side | Once per visit |
| Notice | After a save (below) | Every save |

It never reacts to what you typed. The art reads no data and keeps no memory, so the awareness is pure timing.

### The notice (the signature moment, 2 s)

1. **0–300 ms:** every star pulses outward, fast, each trailing a fading tail. They radiate from a point a little up and
   right of centre, so the spread is uneven, and the further a star is, the harder it is thrown.
2. **300–2000 ms:** they ease slowly back.

No flash, no sound, no shake. The screen stays readable and usable throughout.

## Art slots

| Slot | Gesture | Suggested build |
| --- | --- | --- |
| `backdrop` | The void, sparse stars, blinks | One canvas |
| `header` | A hairline brighter at its left end | CSS |
| `panel` | Cold rim on the left and bottom edges only | CSS (cards are many) |
| `divider` | A rule with a short gap, as if something passes in front | CSS |
| `empty` | Nothing but the space around the line | CSS |
| `wait` | A short line whose bright end slowly turns toward the lower left | CSS |
| `tile` | A thin crescent of cold light around the lower left of the icon | CSS or SVG |
| `done` | The notice | Canvas or SVG |

With reduce motion on: no blinks or drifting. Stars stay uneven and rim light stays. There is no notice.

## In each app

The character is the same everywhere. Only the data colors change.

| App | Its role in the station | Care needed |
| --- | --- | --- |
| Hub | The instrument rack | The one place the rim light is easiest to read |
| Login | The airlock | Backdrop only. Stillest screen |
| Wachter | A chart you are drawing of things that connect | Lines stay crisp; 6 book colors stay distinct |
| Expenses | The stores ledger | 14 warm and mid tones, told apart over near-black |
| Exercise | Keeping the body in order | 2 warm accents; progress lines clearly visible |
| Cycle | The private calendar | All 7 day colors distinct, both pain colors at 3:1 or better. No extra effects on the spiral |
| Nutrition | Rations and mass | 4 macro colors distinct |
| SFDX | The reference shelf | Calmest reading surface; no art behind code |
| To-do | Matters still open | 2 list colors distinct |

### A new app

Before styling a new app in this theme, decide these and add its row to the table above:

- What role does it play in the station?
- Which colors are its data? Keep them warm and easy to tell apart.
- What needs quiet here (code, dense charts, private records)?
- Its empty and waiting lines, as plain readouts, added to the words table below.

The five laws and the existing behaviors apply unchanged. A new app does not invent a new behavior for the dark.

## Words

It has no words. These are the station's own plain readouts, so they are short, neutral and never written as its voice.

| App · key | English | 中文 |
| --- | --- | --- |
| All · `loading` | Loading… | 加载中… |
| All · `end` | End of record. | 记录到此为止。 |
| To-do · `empty` | Nothing to do. | 没有待办事项。 |
| Expenses · `noEntries` | No entries yet. | 暂无记录。 |
| Expenses · `noRange` | No entries in this range. | 此范围内没有记录。 |
| Exercise · `noSets` | Nothing logged this day. | 这一天没有记录。 |
| Exercise · `noHistory` | No workouts logged yet. | 还没有训练记录。 |
| Exercise · `noExercises` | No exercises found. | 没有找到动作。 |
| Exercise · `noMatch` | No matching exercises. | 没有匹配的动作。 |
| Exercise · `noRoutines` | No routines found. | 没有找到训练计划。 |
| Exercise · `noRoutinesYet` | No routines yet. Create one in Library, or use Save as routine. | 还没有训练计划。可在动作库中创建，或使用「保存为训练计划」。 |
| Exercise · `prHint` | Pick an exercise to see its trend. | 选择一个动作查看趋势。 |
| Exercise · `prNoData` | No sets for this exercise in this range. | 此时间段内该动作没有记录。 |
| Nutrition · `noEntries` | Nothing logged this day. | 这一天还没有记录。 |
| Nutrition · `noMatch` | No match. | 没有匹配项。 |
| Nutrition · `noGoals` | No goal set yet. | 尚未设置目标。 |
| Nutrition · `noWeights` | No weights logged yet. | 还没有体重记录。 |
| Nutrition · `noFoods` | No saved foods yet. | 还没有常用食物。 |
| Nutrition · `noPercent` | No complete days with entries and a goal in this range. | 这段时间没有完整、有记录且有目标的日子。 |
| Cycle · `notEnough` | Not enough data yet. Figures appear after two completed cycles. | 数据还不够。完成两个周期后显示统计。 |

Only `end` changes. Everything else keeps the app's wording, on purpose.

## It would never

- Jump out, flash, glitch, shake or make noise.
- Show gore, decay, insects or bodies.
- Corrupt text or fake an error, a data loss or a broken screen.
- Seem to judge what you recorded, or remind you of what you did not.
- Perform on command. Tapping it does nothing.

## How to tell it works

The first day it looks like a very plain dark theme. Some days later you catch two stars going out and are not sure you saw it. After a save, you find yourself waiting a second before you leave.
