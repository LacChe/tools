# Theme stories

Every theme is a story. All stories live here, one file per theme, named `<theme id>.md`. Read a theme's story before
changing how that theme looks, or before dressing a new app in it.

| Theme | Story | Status |
| --- | --- | --- |
| The Attentive Dark · 凝渊 | [attentive-dark.md](attentive-dark.md) | Built |
| The Hearthside Apothecary · 炉边药铺 | [hearthside-apothecary.md](hearthside-apothecary.md) | Story agreed, not built |

`default` has no story: it is the look the apps started with.

## What a story holds

A story is written before the theme, with enough depth to guide building it, and the owner approves it before anything
is built. It says:

- The name in English and Chinese, and the theme id
- Who or where this is, and its personality
- The rules that never bend
- Material, light, shape, type and movement
- What goes in each art slot
- How each function behaves (save, loading, empty, end of list and so on), never app by app
- Its words, or why it has none (a story may have no voice)
- What it would never do

Machinery and limits are in [../themes.md](../themes.md). Where a story and that file disagree, that file wins.

## Adding an app

Stories describe behavior by function, so a new app needs no new story rows. It needs only its theme files: data colors
and icon paint (see `CONVENTIONS.md`, Themes).
