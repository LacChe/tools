# The design bar for themes

For a graphic design model joining `LacChe/tools`. Written from the repo as of 2027-01-01 (commit `fdfe826`).
`docs/themes.md` covers the machinery and limits. This file covers quality and judgment.

## Look before you design

1. Take a fresh clone.
2. Read `docs/themes.md`, then both stories in `docs/stories/`.
3. Read the history: `git log --oneline -- themes docs/stories`. The later fixes teach the most.
4. Render both themes: `node scripts/screenshots.mjs --theme <id> --out <folder>`, and open
   `preview/?theme=<id>&app=<app>` to see movement.
5. Screenshots miss loading, end of list and save. Trigger those and look at each drawing large and at phone size.

## The bar in one sentence

A stranger should know which world they are in from any screen, including a plain form, and still read every number
at a glance.

## Two worked examples

| | The Hearthside Apothecary | Shimmering Void |
| --- | --- | --- |
| World | A cottage that likes to listen | A vast spiral of dust that breathes |
| Materials | Ivory paper, walnut and brass, watercolour, plum ink, glazed tile | Pure black, silver dust, hard white hairlines |
| Character comes from | Residents and small household touches | Light, particles and rhythm |
| Type | Fraunces for titles | Futura or Jost, thin and wide-spaced |
| Voice | Short, homely, chatty | None |
| Movement | One resident at a time, small actions | A 7 s breath, a glint, a surge on save |

Do not copy either. Match their commitment: each carries one idea through type, edges, color, movement and words.

## Lessons the owner taught

| Fell short | Wanted instead |
| --- | --- |
| Drawings in differing styles | One hand: same ink, light, texture and level of detail |
| Dusty, rustic-poor fantasy | Sophisticated, clean, glowing, cute and cozy |
| Several actions in one moment | One situation, one small action |
| Behavior designed app by app | Behavior designed by function |
| An awareness so faint it hardly showed | Effects you can really see on a phone, including on list rows |
| A soft gradient glow on card edges | A crisp, clean-cut swell, not too intense |
| Needing app changes | Work inside the slots and CSS values. Ask before going beyond |

## How to draw

- **One style sheet first.** Fix the ink color, line weights, light direction, shadow, texture and detail level.
  Draw every object from it. Review all objects side by side.
- **Apothecary standard:** watercolour fills with grain, a fine plum outline, soft highlights and a contact shadow.
  Faces only on Cinder, Wick, Bristle and Old Copper. Cinder has a readable snout, horn, ridge and scales.
- **Void standard:** light itself is the drawing. Thousands of small dots with depth and flow, and hairlines lit from
  one consistent point.
- A flat icon-like shape beside a painted one fails. So does a painted object beside an untouched default control.
- Judge the silhouette at phone size first, then the texture.

## Every area

| Area | Ask | The bar |
| --- | --- | --- |
| Page background | What is this world made of? | A real material or space that stays behind the reading |
| Title bar | How does the world greet you? | A signature piece (walnut with Wick; a glint on a hairline) |
| Cards and list rows | What is an edge here? | Treated on every box, rows included |
| Section headings | What separates things here? | A specimen label and ribbon; a creeping gap |
| Buttons, inputs, tabs | Of the same material? | Restyled shape and color, same size, selected state unmistakable |
| Sheets and popups | Does the world survive a popup? | Same edges, type and small touches as cards |
| Hub tiles and icons | Can each tool be told apart? | Same shapes, painted in the theme's hand |
| Charts, calendar, spiral, graph | What carries meaning? | Data first. Colors distinct, shapes unchanged, decoration only around them |
| Dense reference and code (SFDX) | What needs calm? | The quietest surface; nothing behind code |
| Sign-in | What is the threshold like? | Clearly in the world, and still |
| Type | What voice do letters have? | A deliberate title face; body text and figures easy to read |

## Every situation

| Situation | Apothecary | Void | Rule |
| --- | --- | --- | --- |
| Loading | Old Copper steams | The flow speeds up | Must also suit an error shown in the same place |
| End of list | Cinder sleeps | "End of record." | A small reward for arriving |
| Empty list | Bristle naps | Room and stillness | Never guilt. Keep any instruction |
| Save | A jar is corked and sealed | The dots stretch and shake | Done within 2 s, one look for every save |
| Resting | Wick flickers | The spiral breathes | Alive, never demanding |
| Press | Buttons give a little | Stays solid | Feedback never shifts layout |
| Reduced motion | Still pictures | Everything holds still | Must still look finished |

## Movement

- Give every movement a reason inside the story, and a duration.
- Decide who has the turn when two things could move.
- Numbers, text, charts and controls never move or change brightness.
- Nothing flashes. Stop timers when the art is removed.

## Words

Only empty, loading and end lines change, in English and Chinese. SFDX is not reworded. Write each language so it
sounds natural, or say why the theme has no voice. Never comment on spending, food, exercise or bodies.

## A situation nobody listed

1. Name its function (waiting, succeeding, choosing, warning, and so on).
2. Ask what this world would do, using materials and residents it already has.
3. Choose the smallest gesture that reads.
4. Check that it works in every app, with no app change.
5. If it will not fit the slots, show it and ask the owner.

## Process

Story, then three directions, then a tuning sample with controls, then all apps, then the phone. The owner approves
each stage. Show pictures and moving samples, not descriptions.

## Before you show the owner

- [ ] I looked at every screenshot, and at loading, end and save.
- [ ] All drawings look made by one hand.
- [ ] No area still looks like `default`.
- [ ] Data colors are easy to tell apart.
- [ ] Text is 4.5:1 and edges and icons 3:1, also over textures.
- [ ] Reduced motion looks finished.
- [ ] `node scripts/theme-check.mjs <id>` and `node --test tests/*.test.mjs` pass.
- [ ] No image files or outside links, at most 300 KB, no user data read.

Report what you could not check, such as real-phone speed, battery use or Chinese fonts.
