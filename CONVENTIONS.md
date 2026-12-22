# Conventions

1. **App id.** Every tool has one id, used in `tools.json`, the folder name `tools/<id>/`, the database prefix and the `data-app` attribute. Non-tool pages use `hub` (index) and `login`.
2. **Database naming.** All tables, functions, policies and constraints are `snake_case` and start with the app id: `<id>_<thing>`. Shared infrastructure starts with `hub_`. Examples: `wachter_items`, `expenses_entries`, `hub_app_access`.
   - Policies: `<table>_<purpose>`. Unique constraints: `<table>_<columns>_key`.
   - Text shown to users has a language suffix: `label_en`, later `label_zh`.
   - Small lookup lists (categories, currencies) are tables with a text key, `label_en` and `sort_order`.
3. **Access is per app, and is data.** Table `hub_app_access (user_id, app_id)` says who may use which app. Row-level security on every app table calls `public.hub_has_access('<id>')`. Never put user ids in policies.
4. **Row-level security is mandatory** on every table. Only the publishable Supabase key ships in the browser.
5. **CSS uses variables only.** This covers the whole look, not only color: text sizes and gaps are written as `calc(<n>px * var(--text-scale))` or `* var(--space-scale)`, and weights, borders, radii, line widths, state opacity and motion are variables. Layout dimensions and drawing geometry may be plain values. No hex, `rgb()` or `rgba()` outside the token blocks: the `:root` block in `base.css` (shared tokens) and the `[data-app="..."]` blocks in `theme.css` (tokens only one app uses, such as the expense `--cat-*` colors). For translucent colors use `color-mix(in srgb, var(--token) N%, transparent)`. Icon files are the one exception (rule 9).
6. **Load order on every page:** `base.css`, then `theme.css`, then the app's own `style.css`.
7. **Themes.** Every page sets `<html data-app="<id>">` and loads `shared/theme.js` before its stylesheets. In `theme.css`, `[data-app="<id>"]` is an app's default theme and `[data-app="<id>"][data-theme="<name>"]` a named one that lists only what differs. The choice is saved per device (`localStorage` key `hub.theme.<id>`). An app that holds several tools (SFDX) gives each tool a hue: a `[data-app="<id>"] [data-tool="<tool>"], [data-app="<id>"][data-tool="<tool>"]` block in `theme.css` sets `--tool`; the tool's card carries `data-tool`, and its page sets `data-tool` on `<html>`, which makes `--tool` the page accent. Adding a tool is one block, one card and one attribute.
8. **Shared UI pieces live in `base.css`.** An app's own stylesheet holds only what is specific to that app. When a second app needs a rule, move it to `base.css` then, not before.
   - Opt-in utilities in `base.css`: `class="no-scrollbar"` on `<html>` hides the scrollbar on the page and its panels (to-do, SFDX).
   - Stylesheet links carry `?v=N`. When `base.css` or `theme.css` changes, give both the same new number on every page (hub, login and all apps). When an app's `style.css` changes, bump that app's own number. This stops a browser from mixing a cached file with a new one.
9. **Icons** are single SVG files on a 48x48 grid: `tools/<id>/icon.svg` for each tool and `icons/hub.svg` for the hub itself. Colours come only from four classes defined in a `<style>` block at the top of each file: `c1` / `c2` are strokes (accent / accent-2) and `t1` / `t2` are soft fills of the same colours. Each class reads the theme variable with a hex fallback, e.g. `var(--accent, #c9a24b)`. The hub inlines the file into an element carrying that app's `data-app` and `data-theme`, so the app's own colours apply; the fallback is only what a browser tab shows, because a favicon cannot see the page's variables. If an app's default colours change, update the fallbacks in its icon. Every page links its icon as the tab favicon: `<link rel="icon" type="image/svg+xml" href="icon.svg">` on a tool page, `icons/hub.svg` on the hub and login pages. The hub inlines every icon into one page, so their `<style>` rules are shared: an icon that needs different colours or classes must prefix its class names and ids with its own (`n-` nutrition, `exp-` expenses, `cyc-` cycle), as those three do to use their macro, category or day colours. Keep their fallbacks matching `theme.css`.
10. **User-supplied text** is inserted with `textContent`, never `innerHTML`. The one exception is Wachter's entry bodies, which are stored as HTML: they are shown only through `tools/wachter/sanitize.js`, which keeps a fixed list of tags and drops everything else.
11. **Shared code lives in `shared/`.** `shared/dates.js` has the local-date helpers; `shared/i18n.js` has the language machinery. Do not copy either into an app.
    - **Reading and saving data** goes through `shared/data.js`: saved copies show first and saves go on a queue. How it works and how to add a screen or a kind of save: `docs/network.md`.
12. **Language.** The language is chosen only in the hub's settings and saved per device (`localStorage` key `hub.lang`); every app and the login page just read it, so apps have no language control and nothing to re-render on a change (the page is loaded fresh in the chosen language). UI text lives in code: each app's `i18n.js` holds its own strings and builds its translator with `createI18n({ strings })`; words every app needs (Home, Save, Close, ...) are in `shared/i18n.js` and an app string with the same key overrides them. Text that comes from the database has `_en` / `_zh` columns and is shown with `nameOf` / `labelOf`, never translated in code. **Exception: SFDX is English only** (no `i18n.js`; its `name_zh` in `tools.json` is the same "SFDX", like Wachter); its pages hard-code their few status messages.
13. **Install and push.** The hub is the one installable app: `manifest.webmanifest` and `sw.js` sit at the site root, and the service worker covers every tool, so a tool needs no install, push or offline code of its own. Every page registers it (`shared/sw-register.js`, loaded by `auth.js`), and it keeps a copy of the app's files so pages open offline (`sw-rules.js`; the file list `sw-files.js` is generated by the `precache.yml` workflow). Only the hub and login pages carry the manifest and `apple-touch-icon` tags. Notifications are switched on in the hub's settings (`push.js`) and sent by a Supabase function as `{ title, body, url }`, where `url` is relative to the hub root (e.g. `tools/expenses/`). The PNGs in `icons/` (`icon-192`, `icon-512`, `apple-touch-icon`) are `icons/hub.svg` drawn at 84% on a `--bg` square, because iOS cannot use SVG for the home screen. To change the app icon, edit `hub.svg` and render the three PNGs again.
14. **Tests come first.** Before adding or changing behavior (a new app, a new rule, a change to an existing one), design the tests, then write the code. See "Testing" below.

## Design philosophy

These are goals for all new work. Where older code falls short, bring it in line when you touch it.

- **Works offline by default.** A new app or screen opens with no connection, shows the last data it saw and queues its saves (`shared/data.js`; recipes in `docs/network.md`). Something that needs the server is an exception: the owner agrees to it first, and it is listed in `docs/network.md`.
- **Dark only.** There is no light mode, and the system light/dark setting is ignored.
- **Each app has its own identity** and its own themes. Do not assume apps look alike.
- **Repainting is easy.** A theme changes the whole look and feel by changing values only, never markup, layout code or scripts. That covers colors, fonts, text sizes, border widths and radii, spacing, shadows, motion and any other experiential setting.
- **Values are named by their job** (accent, danger, panel border), not by what they look like.
- **Icons belong to their app** and reflect its colors.
- **A theme must stay usable.** Text is readable, colors that carry meaning are easy to tell apart, and controls are easy to see and tap.

## Keeping code simple

- **Look in `shared/` first.** Do not write a helper that is already there.
- **Share on the second use.** When a second tool needs the same code, move it to `shared/`. Code that only looks alike but behaves differently stays apart.
- **One address per module.** Every import of a file uses the same `?v=N`, or none uses one. Two addresses load the module twice.
- **Delete what is unused.** Import from the file that owns a thing; do not pass it through another file.
- **Say what a file owns** in a comment at its top. Comments describe the code as it is now, not the steps that built it.

## Testing

New code and new apps are designed test first. The expected results come from the owner, not from the code: a test that only repeats what the code does proves nothing.

1. **Write examples first.** For a new app or screen, include what happens with no connection. Describe the behavior as situations: *given* a state, *when* something happens, *then* a result (for example "weight unit lb, a set stored as 45 kg, it shows 99.21 lb"). Give each example an id. Keep them in the owner's stories doc (or, for a small change, in the pull request description).
2. **The owner confirms the expected result.** Claude or a developer may draft the examples, but only examples the owner has marked Confirmed become tests. When the code and a confirmed example disagree, either the code has a bug (fix it) or the rule is unclear (ask the owner, update the example, then change the test). Never change a test just to make it pass.
3. **Then write the tests, then the code.** Tests fail first and pass once the behavior exists. Name each test after its example id (`test("X2.3 three identical sets show as 3 x 10 @ 45 kg", ...)`).
4. **Keep rules testable.** Logic goes in plain modules (`logic.js`, `rules.js`, `units.js`) that take values in and return values out, with no page, DOM or database code, so Node can import them. Pages only read input, call the rules, and show the result. Where a rule needs time or storage, pass it in or fake it in the test.
5. **How tests run.** Plain Node, no dependencies: `node --test tests/*.test.mjs` from the repo root. Files are `tests/<app>.test.mjs`. GitHub runs them on every pull request (`.github/workflows/tests.yml`); a pull request with a failing test is not merged.
6. **What is not unit tested** (it needs a page or the database, such as saving a row or a click flow) is listed in the pull request as left for end-to-end tests, so the gap is visible.
7. **A bug fix starts with a test** that fails because of the bug.
8. **When code changes, bump the `?v=N`** on its imports as usual (rule 8): a new `rules.js` extracted for testing needs the version on every page that imports it.
