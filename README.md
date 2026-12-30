# Tools

A small static site of personal tools behind one sign-in, with Supabase as the backend. There is no build step:
the files are served as they are.

## Folders

| Path | Holds |
| --- | --- |
| `index.html`, `hub.js` | The hub: the list of tools and the settings |
| `login.html`, `auth.js` | Signing in and out, the Supabase client |
| `sw.js`, `sw-rules.js`, `sw-files.js` | Opening offline and notifications (`sw-files.js` is generated) |
| `push.js` | Notification setup |
| `base.css`, `themes/` | Shared styles and the themes (see [docs/themes.md](docs/themes.md)) |
| `preview/` | One page showing every shared component, for designing themes |
| `shared/` | Code used by more than one page (saving, languages, dates, database and page helpers) |
| `tools/<id>/` | One tool each; `tools.json` lists them |
| `android/` | The to-do home screen widget ([README](android/README.md)) |
| `db/` | A generated copy of the database schema |
| `tests/` | Unit tests: `node --test tests/*.test.mjs` |

## Inside a tool

`index.html` is the page, `app.js` starts it, `i18n.js` holds its words and `style.css` its own styles.
Rules that can be tested without a page are in `rules.js` or `logic.js`. Larger tools split screens or dialogs into their own files. Every JavaScript file begins with a
comment saying what it does.

## Read before changing code

- [CONVENTIONS.md](CONVENTIONS.md): naming, styling, simplicity and testing.
- [docs/network.md](docs/network.md): how pages read and save data.
