# Themes

One theme restyles the hub and every app, and each theme is a story with its own personality. It is chosen in the hub's
settings and saved per device. `default` is the look the apps started with.

## Making a theme

1. `node scripts/new-theme.mjs <id> "<name>" "<名称>"` copies the default into `themes/<id>/`.
2. Write the story in [`docs/stories/<id>.md`](stories/README.md), then change the values and add art and words.
3. Look at it: serve the repo root (`python3 -m http.server`) and open `preview/?theme=<id>&app=<app>`.
4. Screenshot every screen with sample data, no sign-in (needs Playwright):
   `node scripts/screenshots.mjs --theme <id> --out <folder>`.
5. `node scripts/theme-check.mjs <id>` lists what is missing or unreadable. A copy of the default starts with the
   default's own contrast misses (`tests/theme-known-contrast.json`); a theme has to fix them.
6. After adding files, run `node scripts/new-theme.mjs <id>` again: `themes.json` lists what is saved for offline use.

## What is in a theme

| File | Holds |
| --- | --- |
| `shared.css` | Values every app shares, under `[data-theme="<id>"]` |
| `apps/<app>.css` | That app's own values (data colors, chart drawing), under `[data-theme="<id>"][data-app="<app>"]` |
| `icons.css` | `--icon-1` to `--icon-4` for each app: what paints its hub icon |
| `art.js` | Drawn art, `window.hubArt = { slot: (layer, { still }) => cleanup }` |
| `words.js` | Reworded flavor strings, `window.hubWords = { en: { "*": {}, todo: {} }, zh: {} }` |
| `fonts/*.woff2` | Optional. Latin subsets, `font-display: swap`, licence in `docs/font-licenses/`. A saved font is never re-fetched, so a changed one needs a new file name |

- An app's file wins over `shared.css`. Apps that set their own page colors (Wachter, Exercise, To-do) need them
  changed there too.
- The variable names are the ones in `themes/default/`. A theme sets every one of them.
- SFDX: a tool's hue is `[data-theme="<id>"][data-app="sfdx"] [data-tool="<tool>"]` (and the same without the space).
- Every selector starts from `[data-theme="<id>"]`, so one theme cannot leak into another.

The story is not part of the theme folder: every theme's story is in [`docs/stories/`](stories/README.md).

## The apps a theme dresses

| App | What it is for | What needs its own design | Icon colors |
| --- | --- | --- | --- |
| Hub | A grid of the tools, plus settings | Tiles | |
| Login | Signing in | | |
| Wachter | A web of practices and what each builds on | 6 book colors (2 in use), boxes, connecting lines, a detail sheet | 2 |
| Expenses | Spending records and reports | 14 category colors, ratio bars, donut and trend chart | 4 |
| Exercise | Workout log, history, progress and exercise library | 2 accents, progress charts | 2 |
| Cycle | Menstrual cycle tracker, drawn as a spiral of days | 7 day colors (position in the cycle and pain), spiral | 4 |
| Nutrition | Food, macros and weight | 4 macro colors, trend graphs, calendar, bottom sheets | 3 |
| SFDX | Salesforce developer reference | A hue for each tool | 2 |
| To-do | Short-term and long-term tasks | 2 list colors, list card and bubbles | 2 |

## Art slots

CSS art targets the selector; drawn art exports a function named after the slot. The list is `SLOTS` in
`shared/theme-rules.js`.

| Slot | Elements |
| --- | --- |
| `backdrop` | `body` |
| `header` | `.bar` |
| `panel` | `.panel, .card` |
| `divider` | `.sec-title, .section-label` |
| `empty` | `.empty` |
| `wait` | `.status, .list-end` |
| `tile` | `.tile` |
| `done` | No element: a full-screen layer for two seconds after a save |

Where each slot shows up:

| Slot | What it is | Where it appears |
| --- | --- | --- |
| `backdrop` | Behind the whole page | Everywhere |
| `header` | Around the title bar | All but Login and Wachter |
| `panel` | Frames and corners of cards and sheets | All but Login |
| `divider` | Section headings | Hub, Expenses, Exercise, Cycle, SFDX |
| `empty` | A list with nothing in it | Expenses, Exercise, Cycle, Nutrition, To-do |
| `wait` | Loading and end-of-list lines | All apps except Hub and Login |
| `tile` | Around a hub icon, not its shape | Hub |
| `done` | Two seconds over the screen after a save | Expenses, Exercise, Cycle, Nutrition, To-do |

An unfilled slot stays empty.

A theme that paints its own textures (no image files) may put a `<style>` inside its `backdrop` layer to hand them to
its CSS, as The Hearthside Apothecary does. It goes away with the layer, and the CSS must read fine without it.

`layer` sits behind the content, takes no taps and is hidden from screen readers. Draw only inside it. With `still` true
(reduced motion, or the page is hidden) draw without movement. The cleanup stops timers and animation frames.

## Chart details

Apps carry a few extras that only a theme shows. They draw nothing in the default look:

| Detail | A theme turns it on with | Where |
| --- | --- | --- |
| Dust around a donut slice (`.donut-glow`) | `--expenses-glow-dots` above 0 | Expenses reports |
| A star on each chart point (`.star-mark`) | `.star-mark { display: inline; }` | Nutrition trends, Exercise progress |

## Words

Only the keys in `FLAVOR` (`shared/theme-rules.js`) can change: empty states, waiting and end-of-list messages. Each
needs English and Chinese (SFDX is English only, and its messages are not reworded). App names, buttons and field labels
stay. Where a line also tells the owner what to do, keep that information.

## Limits

A theme changes character, never usability.

- Layout, control positions and behavior stay the same. No control gets smaller.
- Text has at least 4.5:1 contrast. Large marks, icons and control edges have at least 3:1.
- Colors that carry meaning stay easy to tell apart, also over textures (not checked by a test: look).
- Art sits behind content. Animation respects the reduce-motion setting.
- Theme code reads no user data, storage or network.
- No image files and no outside links. CSS, SVG written as code, canvas, and JavaScript only where needed.
- At most 300 KB, fonts included.

The home screen icon and the Android widget keep the default look.

## Brief for the theme designer

Read [design-bar.md](design-bar.md) first: the quality and depth expected in every area and situation.

**Your job.** Give a small set of personal tools a character. A theme is a story, not a color scheme. Someone should
sense who it is from an empty list or the moment after a save.

**Find the story first.** Talk with the owner before drawing anything. Ask a few questions at a time and offer things to
react to. Who or where is this, and what moment are we in? What would it notice, care about or find funny? What is it
made of, and how do light, weight and movement behave there? How does it speak, in English and in Chinese? What would
it never do?

**Think past the screen.** Design the expression first and leave code for later. Look for character in rhythm, spacing,
letter shapes, edges, stillness, timing and wording, not only in pictures. Question your first idea. Choose a few
gestures that belong only to this story and leave quiet room around them: these are tools used every day.

**Choose your tools for the collaboration.** Check what your session offers and pick what lets the owner see and respond
fastest: a design canvas, live pages with sliders and toggles, side-by-side screenshots, animated samples, reference
images. Show rather than describe, and say why you chose each tool.

**Fit it to every app.** Carry the same character into all of them, and tune data colors, charts and icon paint for
each. A new theme is light or dark as the story wants.

**When an idea does not fit.** Do not trim it to the slots. Show it, explain what it needs and ask the owner whether to
add that to the system.

**Stages**, each approved by the owner before the next:

1. Story: a conversation, then a short story in `docs/stories/<id>.md`, and its name in English and Chinese.
2. Directions: three clearly different takes, each on one real screen.
3. Tuning: a live sample with controls for the open choices.
4. All apps: screenshots of every app and state.
5. On the phone: ship or revise.

**Handing over.** You are done when the story is saved, the theme passes the checks and the owner has seen every app.
If you cannot run the code, give the approved story, visuals, colors, type and wording to a coding model along with
this file.
