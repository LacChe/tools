# Conventions

1. **App id.** Every tool has one id, used in `tools.json`, the folder name `tools/<id>/`, the database prefix and the `data-app` attribute. Non-tool pages use `hub` (index) and `login`.
2. **Database naming.** All tables, functions, policies and constraints are `snake_case` and start with the app id: `<id>_<thing>`. Shared infrastructure starts with `hub_`. Examples: `wachter_items`, `expenses_entries`, `hub_app_access`.
   - Policies: `<table>_<purpose>`. Unique constraints: `<table>_<columns>_key`.
   - Text shown to users has a language suffix: `label_en`, later `label_zh`.
   - Small lookup lists (categories, currencies) are tables with a text key, `label_en` and `sort_order`.
3. **Access is per app, and is data.** Table `hub_app_access (user_id, app_id)` says who may use which app. Row-level security on every app table calls `public.hub_has_access('<id>')`. Never put user ids in policies.
4. **Row-level security is mandatory** on every table. Only the publishable Supabase key ships in the browser.
5. **CSS uses variables only.** This covers the whole look, not only color: text sizes and gaps are written as `calc(<n>px * var(--text-scale))` or `* var(--space-scale)`, and weights, borders, radii, line widths, state opacity and motion are variables. Layout dimensions and drawing geometry may be plain values. No hex, `rgb()` or `rgba()` outside the token blocks: the `:root` block in `base.css` (shared tokens) and the `:root[data-app="..."]` blocks in `theme.css` (tokens only one app uses, such as the expense `--cat-*` colors). For translucent colors use `color-mix(in srgb, var(--token) N%, transparent)`. Icon files are the one exception (rule 9).
6. **Load order on every page:** `base.css`, then `theme.css`, then the app's own `style.css`.
7. **Every page sets `<html data-app="<id>">`.** This lets `theme.css` restyle one app: `:root[data-app="expenses"] { --accent: ...; }`.
8. **Shared UI pieces live in `base.css`.** An app's own stylesheet holds only what is specific to that app. When a second app needs a rule, move it to `base.css` then, not before.
   - Stylesheet links carry `?v=N`. When `base.css` or `theme.css` changes, give both the same new number on every page (hub, login and all apps). When an app's `style.css` changes, bump that app's own number. This stops a browser from mixing a cached file with a new one.
9. **Icons** are single SVG files on a 48x48 grid: `tools/<id>/icon.svg` for each tool and `icons/hub.svg` for the hub itself. Colours come only from four classes defined in a `<style>` block at the top of each file: `c1` / `c2` are strokes (accent / accent-2) and `t1` / `t2` are soft fills of the same colours. Each class reads the theme variable with a hex fallback, e.g. `var(--accent, #c9a24b)`. The hub inlines the file, so the page's theme variable wins; the fallback is only what a browser tab shows, because a favicon cannot see the page's variables. If the default theme's colours change, update the fallbacks in all four files. Every page links its icon as the tab favicon: `<link rel="icon" type="image/svg+xml" href="icon.svg">` on a tool page, `icons/hub.svg` on the hub and login pages. One exception: the nutrition icon is a three-layer pyramid in its macro colors, with its own classes `n-fat` / `n-protein` / `n-carbs`. The `--macro-*` variables exist only on nutrition pages, so the hub and the favicon show the fallbacks; keep them matching `theme.css`.
10. **User-supplied text** is inserted with `textContent`, never `innerHTML`. The one exception is Wachter's entry bodies, which are stored as HTML: they are shown only through `tools/wachter/sanitize.js`, which keeps a fixed list of tags and drops everything else.
11. **Shared code lives in `shared/`.** `shared/dates.js` has the local-date helpers; `shared/i18n.js` has the language machinery. Do not copy either into an app.
12. **Language.** The language is chosen only in the hub's settings and saved per device (`localStorage` key `hub.lang`); every app and the login page just read it, so apps have no language control and nothing to re-render on a change (the page is loaded fresh in the chosen language). UI text lives in code: each app's `i18n.js` holds its own strings and builds its translator with `createI18n({ strings })`; words every app needs (Home, Save, Close, ...) are in `shared/i18n.js` and an app string with the same key overrides them. Text that comes from the database has `_en` / `_zh` columns and is shown with `nameOf` / `labelOf`, never translated in code.
13. **Install and push.** The hub is the one installable app: `manifest.webmanifest` and `sw.js` sit at the site root, and the service worker covers every tool, so a tool needs no install or push code of its own. Only the hub and login pages carry the manifest and `apple-touch-icon` tags. Notifications are switched on in the hub's settings (`push.js`) and sent by a Supabase function as `{ title, body, url }`, where `url` is relative to the hub root (e.g. `tools/expenses/`). The PNGs in `icons/` (`icon-192`, `icon-512`, `apple-touch-icon`) are `icons/hub.svg` drawn at 84% on a `--bg` square, because iOS cannot use SVG for the home screen. To change the app icon, edit `hub.svg` and render the three PNGs again.

## Design philosophy

These are goals for all new work. Where older code falls short, bring it in line when you touch it.

- **Dark only.** There is no light mode, and the system light/dark setting is ignored.
- **Each app has its own identity** and its own themes. Do not assume apps look alike.
- **Repainting is easy.** A theme changes the whole look and feel by changing values only, never markup, layout code or scripts. That covers colors, fonts, text sizes, border widths and radii, spacing, shadows, motion and any other experiential setting.
- **Values are named by their job** (accent, danger, panel border), not by what they look like.
- **Icons belong to their app** and reflect its colors.
- **A theme must stay usable.** Text is readable, colors that carry meaning are easy to tell apart, and controls are easy to see and tap.

