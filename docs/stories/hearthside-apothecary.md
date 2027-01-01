# The Hearthside Apothecary · 炉边药铺

Theme id: `hearthside-apothecary` · Status: built, being tuned

## The story

Once upon a drizzly evening, at the edge of a mossy wood, there stood an apothecary's cottage that leaned a little to one side, because
it liked to listen.

When you step in, the floorboards say hello and the lamps perk up. You are its alchemist, and it has been waiting all
day to help. It believes no task is small: a note of what was spent, a bowl of soup, a mark on the moon chart. Each is an
ingredient, and each deserves a proper jar. The Great Work here is ordinary care, turning a plain day into gold.

It is not a shop. Nothing is bought or sold here: this is earthy, homely provisioning, herbs gathered, jars filling, a fire
kept in.

## Personality

Attentive, fussy, kind, a little proud of its shelves. It chatters, but never scolds. Its residents are its moods.

| Resident | Nature | Appears |
| --- | --- | --- |
| Cinder, a plump salamander | Sleepy, proud, warm | End of a list |
| Old Copper, a kettle | Grumbly, dependable | Loading |
| Bristle, a broom | Tidy, easily flustered | Empty list |
| The jars | Eager busybodies | After a save |
| Twine | Loves tying bows | Section headings |
| Wick, a candle | Shy, gentle | Title bar |

The cottage itself is the heart; no one resident carries it.

Cinder is drawn in profile, chin down, with a real snout, one horn nub and a soft ridge along her back.

## How it is drawn

Painted, never flat: smooth ivory paper, polished walnut with a brass edge, watercolour with fine plum ink lines, all made
in code. The feeling is a sophisticated, cute and cozy fantasy, clean and glowing, never dusty or rustic-poor. Only Cinder,
Wick, Bristle and Old Copper have faces; jars, toadstools and herbs do not. Small touches: ribboned herb bunches under the beam,
headings as specimen labels, moonflowers, lavender and a few gilt stars in the margins, a low hearth of glazed tiles with a brass trim along the bottom, and a
wax seal after the cork. Hub icons are painted from the shapes in each icon.svg.

## Rules that never bend

1. One situation, one small action.
2. Only one resident moves at a time.
3. Residents stay at the edges and never cover text, numbers, charts or controls.
4. Behavior belongs to a function, so any new app gets it without a new design.
5. Never judge spending, food, exercise or bodies. No health advice, skulls or poison.

## Look

| Thing | Feel | Starting value |
| --- | --- | --- |
| Page | Smooth ivory | `#f9f1e8` |
| Cards | Lighter paper | `#fffaf3` |
| Ink | Deep plum | `#3b2440` |
| Quiet ink | Soft plum | `#5f4862` |
| Control edges | Honey wood | `#8a6a47` |
| Main accent | Copper | `#8f481f` |
| Second accent | Teal | `#2f6b66` |
| Third | Berry | `#8e3b5e` |

Soft rounded corners, slightly hand-made edges, small warm shadows. A storybook serif (Fraunces) for titles and headings, plain
readable text elsewhere. Drawings have simple shapes and a warm brown outline, readable at phone size.

Data colors stay distinct. Alchemy can inspire them: the seven classical metals for the cycle's seven day colors, the
four elements for the four macros. Meaning and contrast come before the theme.

## By function

Behavior belongs to what is on screen, never to one app. A new app needs only its data colors and icon paint.

| Function | Slot | What happens |
| --- | --- | --- |
| Page | `backdrop` | Still parchment and wood |
| Title | `header` | Wick gives a steady glow |
| Card | `panel` | Paper with a tied corner |
| Heading | `divider` | A satin ribbon with one fresh sprig |
| Loading | `wait` (`.status`) | Old Copper puffs three small curls of steam |
| End of list | `wait` (`.list-end`) | Cinder is curled beside the last jar |
| Empty | `empty` | Bristle naps against a bare shelf |
| Save | `done` | A cork pops into one jar |
| Hub icon | `tile` | A little shelf, perfectly still |

With reduce motion, each is a still picture.

## Motion

Only one resident moves at a time. Of those on screen, the first here has the turn and the others hold still: the jar
being sealed, Old Copper, Cinder, Bristle, Wick.

| Who or what | Movement |
| --- | --- |
| Wick | The flame flickers and her glow swells and sinks |
| Old Copper | Three curls of steam rise |
| Cinder | Slow breathing, small z's |
| Bristle | Nods off, tips a little and catches herself, small z's |
| The jar | The cork drops, the jar gives, the seal is pressed |
| Herbs | One swing each time a page is shown, then still |
| Bow | Tied once when a panel opens |
| Buttons and hub icons | Give a little when pressed |

The page, lists, numbers, charts and headings never move.

## Words

The cottage speaks. Short and homely. Lines that tell you what to do keep that information. SFDX is not reworded.

| App · key | English | 中文 |
| --- | --- | --- |
| All · `loading` | Old Copper is thinking about it… | 老铜壶正在琢磨… |
| All · `end` | That’s every jar, dear. | 罐子都在这儿啦。 |
| To-do · `empty` | Nothing to do. Bristle checked twice. | 没有要做的事啦，扫帚查过两遍了。 |
| Expenses · `noEntries` | The jars are waiting. No entries yet. | 罐子们等着呢，还没有记录。 |
| Expenses · `noRange` | No entries on these shelves for this range. | 这段时间的架子上没有记录。 |
| Exercise · `noSets` | Nothing logged this day. | 这一天还没记东西呢。 |
| Exercise · `noHistory` | No workouts logged yet. The pages are fresh. | 还没有训练记录，本子新着呢。 |
| Exercise · `noExercises` | No exercises found. | 没有找到动作呢。 |
| Exercise · `noMatch` | No matching exercises. | 没有匹配的动作呢。 |
| Exercise · `noRoutines` | No routines found. | 没有找到训练计划呢。 |
| Exercise · `noRoutinesYet` | No routines yet. Create one in Library, or use Save as routine. | 还没有训练计划。可在动作库中创建，或使用「保存为训练计划」。 |
| Exercise · `prHint` | Pick an exercise to see its trend. | 选一个动作，看看它的趋势吧。 |
| Exercise · `prNoData` | No sets for this exercise in this range. | 这段时间没有这个动作的记录。 |
| Nutrition · `noEntries` | Nothing logged this day. | 这一天还没记东西呢。 |
| Nutrition · `noMatch` | No match on the shelves. | 架子上没找到匹配项。 |
| Nutrition · `noGoals` | No goal set yet. | 还没有设置目标呢。 |
| Nutrition · `noWeights` | No weights logged yet. | 还没有体重记录呢。 |
| Nutrition · `noFoods` | No saved foods yet. | 还没有常用食物呢。 |
| Nutrition · `noPercent` | No complete days with entries and a goal in this range. | 这段时间没有完整、有记录且有目标的日子。 |
| Cycle · `notEnough` | Not enough data yet. Figures appear after two completed cycles. | 数据还不够。完成两个周期后显示统计。 |

## It would never

Scold, beg, rush, crowd the screen, or bury a number under decoration.

## Examples

The ids the tests use. Drafted from the existing tests; **not yet confirmed by the owner**.

| Id | Expected |
| --- | --- |
| HA1 | The words are the ones in the story's table |
| HA2 | Old Copper waits while loading, Cinder sleeps at the end of a list, an empty line has neither |
| HA3 | Old Copper puffs three small curls of steam |
| HA4 | After a save a cork pops into one jar, then it is sealed, all within 2 seconds |
| HA5 | The art reads no data |
| HA6 | Bristle naps only beside an empty list, not a caption |
| HA7 | Only one resident moves: the jar, then Copper, Cinder, Bristle, Wick |
